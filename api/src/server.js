const path = require('path');
const fs = require('fs');
// Mode local : charger le fichier .env à la racine du projet (dans Docker, Compose fournit déjà les variables)
const envFile = path.join(__dirname, '..', '..', '.env');
if (fs.existsSync(envFile)) require('dotenv').config({ path: envFile, quiet: true });

const express = require('express');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { pool, waitForDb, LOCAL_MODE } = require('./db');
const { groqChat, isConfigured } = require('./groq');
const profile = require('./profile');
const auth = require('./auth');

const app = express();
app.set('trust proxy', 1); // derrière Nginx
// En local, Express sert aussi le site : la CSP stricte de Helmet bloquerait les polices Google et les scripts
app.use(helmet(LOCAL_MODE ? { contentSecurityPolicy: false } : {}));
app.use(express.json({ limit: '200kb' }));

const limiter = (limit, windowMs = 60_000) => rateLimit({ windowMs, limit, standardHeaders: true, legacyHeaders: false });
const aiLimiter = limiter(20);
const formLimiter = limiter(5);
const loginLimiter = limiter(10, 15 * 60_000);

// ---------- Utilitaires ----------
const clean = (v, max = 500) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const isEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
const isConvId = (v) => typeof v === 'string' && /^[a-zA-Z0-9-]{8,40}$/.test(v);
const REQUEST_TYPES = ['meeting', 'projet', 'partenariat', 'autre'];

function sanitizeHistory(messages, maxTurns = 14) {
  if (!Array.isArray(messages)) return [];
  return messages
    .filter((m) => m && ['user', 'assistant'].includes(m.role) && typeof m.content === 'string')
    .slice(-maxTurns)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 2000) }));
}

async function saveRequest(r, source, conversationId = null) {
  const type = REQUEST_TYPES.includes(r.type) ? r.type : 'autre';
  const priority = ['haute', 'normale', 'basse'].includes(r.priority) ? r.priority : 'normale';
  const { rows } = await pool.query(
    `INSERT INTO requests (name, email, company, type, subject, message, preferred_date, priority, source, conversation_id, sector)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id, created_at`,
    [clean(r.name, 120), clean(r.email, 160), clean(r.company, 160), type, clean(r.subject, 200),
     clean(r.message, 3000), clean(r.preferred_date, 80), priority, source, conversationId, clean(r.sector, 80)]
  );
  return rows[0];
}

// ---------- Briefing de l'agent (réglé par Younes dans son espace) ----------
const BRIEF_FIELDS = { accueil: 600, presentation: 2000, offres: 3000, disponibilites: 1000, tarifs: 1000, faq: 6000, consignes: 2000 };

async function getBrief() {
  const { rows } = await pool.query('SELECT data, updated_at FROM assistant_brief WHERE id = 1');
  const data = { ...profile.defaultBrief, ...(rows[0]?.data || {}) };
  return { data, updated_at: rows[0]?.updated_at || null };
}

function buildAssistantPrompt(b) {
  const part = (title, text) => (text && text.trim() ? `\n## ${title}\n${text.trim()}\n` : '');
  return `Tu es l'assistant du site de ${profile.name}, ${profile.title}. Tu parles de Younes à la troisième personne.

# Informations données par Younes (elles priment sur tout le reste)
${part('Présentation', b.presentation)}${part('Offres et services', b.offres)}${part('Disponibilités', b.disponibilites)}${part('Tarifs', b.tarifs)}${part('Questions fréquentes', b.faq)}${part('Consignes', b.consignes)}
# Expertises
${profile.expertises.map((e) => '- ' + e).join('\n')}

# Secteurs accompagnés
${profile.sectors.join(', ')}.

# Méthode
${profile.method.join(' → ')}.

# Règles fixes
- Réponds dans la langue du visiteur.
- N'invente jamais de prix, de références clients, de chiffres ou de disponibilités précises : si l'information n'est pas ci-dessus, propose de transmettre la question à Younes.
- Quand le visiteur veut un rendez-vous, un devis, lancer un projet, un partenariat, ou laisser un message à Younes : demande son nom, son e-mail, l'objet, son entreprise et son secteur si utile, et des créneaux s'il veut un rendez-vous. Puis appelle l'outil create_contact_request.
- N'appelle l'outil qu'avec un nom et un e-mail valide. Ensuite, confirme que Younes a bien reçu la demande.
- priority = "haute" pour un rendez-vous, un projet concret ou une demande urgente d'un décideur.`;
}

const TOOLS = [
  {
    type: 'function',
    function: {
      name: 'create_contact_request',
      description: "Transmet une demande du visiteur (rendez-vous, projet, partenariat, message) dans l'espace privé de Younes.",
      parameters: {
        type: 'object',
        properties: {
          name: { type: 'string', description: 'Nom complet du visiteur' },
          email: { type: 'string', description: 'Adresse e-mail du visiteur' },
          company: { type: 'string', description: 'Entreprise (optionnel)' },
          sector: { type: 'string', description: "Secteur d'activité (optionnel)" },
          type: { type: 'string', enum: REQUEST_TYPES },
          subject: { type: 'string', description: 'Objet court de la demande' },
          message: { type: 'string', description: 'Résumé du besoin, en quelques phrases' },
          preferred_date: { type: 'string', description: 'Créneaux souhaités (optionnel)' },
          priority: { type: 'string', enum: ['haute', 'normale', 'basse'] },
        },
        required: ['name', 'email', 'type', 'subject'],
      },
    },
  },
];

async function runAssistant(history, { allowTools, conversationId, brief }) {
  const messages = [{ role: 'system', content: buildAssistantPrompt(brief) }, ...history];
  let msg = await groqChat({ messages, tools: allowTools ? TOOLS : undefined, temperature: 0.5 });
  let saved = null;
  for (let step = 0; step < 2 && msg.tool_calls?.length; step++) {
    messages.push({ role: 'assistant', content: msg.content || '', tool_calls: msg.tool_calls });
    for (const call of msg.tool_calls) {
      let result;
      try {
        const args = JSON.parse(call.function.arguments || '{}');
        if (call.function.name !== 'create_contact_request') throw new Error('outil inconnu');
        if (!args.name || !isEmail(args.email || '')) throw new Error('nom ou e-mail invalide, redemande-les');
        saved = await saveRequest(args, 'assistant', conversationId);
        if (conversationId) {
          await pool.query('UPDATE conversations SET visitor = $1, email = $2, request_id = $3 WHERE id = $4',
            [clean(args.name, 160), clean(args.email, 160), saved.id, conversationId]);
        }
        result = { ok: true, request_id: saved.id };
      } catch (e) {
        result = { ok: false, error: e.message };
      }
      messages.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(result) });
    }
    msg = await groqChat({ messages, tools: TOOLS, temperature: 0.5 });
  }
  return { reply: msg.content || 'Votre demande a bien été transmise à Younes.', saved };
}

async function logConversation(id, history, reply) {
  if (!id) return;
  const all = JSON.stringify([...history, { role: 'assistant', content: reply }]);
  await pool.query(
    `INSERT INTO conversations (id, messages) VALUES ($1, $2::jsonb)
     ON CONFLICT (id) DO UPDATE SET messages = EXCLUDED.messages, updated_at = NOW(), seen = FALSE`,
    [id, all]
  );
}

// ---------- Santé ----------
app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', db: 'up', ai: isConfigured() ? 'groq' : 'non configurée' });
  } catch {
    res.status(503).json({ status: 'degraded', db: 'down' });
  }
});

// ---------- Assistant public ----------
app.get('/api/assistant/config', async (_req, res) => {
  const { data } = await getBrief();
  res.json({ greeting: data.accueil, active: data.actif !== false });
});

app.post('/api/assistant', aiLimiter, async (req, res) => {
  const body = req.body || {};
  const history = sanitizeHistory(body.messages);
  if (!history.length) return res.status(400).json({ error: 'Message vide' });
  const conversationId = isConvId(body.conversationId) ? body.conversationId : null;
  const { data: brief } = await getBrief();

  let reply;
  let saved = null;
  if (brief.actif === false) {
    reply = "L'assistant est en pause pour le moment. Laissez votre demande dans le formulaire « Parlons de votre projet » : Younes vous répondra personnellement.";
  } else if (!isConfigured()) {
    reply = "L'assistant n'est pas encore activé (clé Groq manquante). Vous pouvez écrire à Younes avec le formulaire en bas de page.";
  } else {
    try {
      ({ reply, saved } = await runAssistant(history, { allowTools: true, conversationId, brief }));
    } catch (err) {
      console.error(err.message);
      return res.status(502).json({ error: "L'assistant ne répond pas pour le moment." });
    }
  }
  await logConversation(conversationId, history, reply).catch((e) => console.error(e.message));
  res.json({ reply, requestSaved: Boolean(saved) });
});

// ---------- Formulaire de contact ----------
app.post('/api/contact', formLimiter, async (req, res) => {
  const b = req.body || {};
  if (!clean(b.name) || !isEmail(clean(b.email))) {
    return res.status(400).json({ error: 'Indiquez votre nom et une adresse e-mail valide.' });
  }
  const row = await saveRequest(b, 'form');
  res.status(201).json({ ok: true, id: row.id });
});

// ---------- Agent Studio (public) ----------
app.get('/api/agents', async (_req, res) => {
  const { rows } = await pool.query(
    'SELECT id, name, role, description, temperature, tone, runs, created_at FROM agents ORDER BY created_at DESC LIMIT 50'
  );
  res.json(rows);
});

app.post('/api/agents', formLimiter, async (req, res) => {
  const b = req.body || {};
  const name = clean(b.name, 80);
  const role = clean(b.role, 120);
  const prompt = clean(b.system_prompt, 4000);
  if (!name || !role || prompt.length < 10) {
    return res.status(400).json({ error: "Donnez un nom, un rôle et des instructions d'au moins 10 caractères." });
  }
  const temp = Math.min(1, Math.max(0, Number(b.temperature) || 0.7));
  const { rows } = await pool.query(
    `INSERT INTO agents (name, role, description, system_prompt, temperature, tone)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING id, name, role, description, temperature, tone, runs, created_at`,
    [name, role, clean(b.description, 500), prompt, temp, clean(b.tone, 40) || 'professionnel']
  );
  res.status(201).json(rows[0]);
});

app.post('/api/agents/:id/chat', aiLimiter, async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM agents WHERE id = $1', [Number(req.params.id)]);
  const agent = rows[0];
  if (!agent) return res.status(404).json({ error: 'Agent introuvable' });
  const history = sanitizeHistory((req.body || {}).messages, 10);
  if (!history.length) return res.status(400).json({ error: 'Message vide' });
  if (!isConfigured()) return res.json({ reply: `[${agent.name}] Mode démo : ajoutez GROQ_API_KEY dans .env pour activer l'IA.` });
  try {
    const system = `${agent.system_prompt}\n\nTu t'appelles ${agent.name}. Rôle : ${agent.role}. Ton : ${agent.tone}. Réponds dans la langue de l'utilisateur.`;
    const msg = await groqChat({ messages: [{ role: 'system', content: system }, ...history], temperature: Number(agent.temperature) });
    await pool.query('UPDATE agents SET runs = runs + 1 WHERE id = $1', [agent.id]);
    res.json({ reply: msg.content });
  } catch (err) {
    console.error(err.message);
    res.status(502).json({ error: "L'agent ne répond pas pour le moment." });
  }
});

// ---------- Connexion à l'espace privé ----------
app.post('/api/auth/login', loginLimiter, (req, res) => {
  if (!auth.ownerConfigured()) {
    return res.status(503).json({ error: 'Espace non configuré : renseignez OWNER_EMAIL et OWNER_PASSWORD (8 caractères minimum) dans .env.' });
  }
  const { email, password } = req.body || {};
  if (!auth.checkCredentials(email, password)) return res.status(401).json({ error: 'E-mail ou mot de passe incorrect.' });
  auth.setSession(req, res);
  res.json({ ok: true });
});

app.post('/api/auth/logout', (_req, res) => {
  auth.clearSession(res);
  res.json({ ok: true });
});

app.get('/api/auth/me', (req, res) => res.json({ connected: auth.isOwner(req) }));

// ---------- Espace privé (toutes les routes exigent la connexion) ----------
const owner = express.Router();
owner.use(auth.requireOwner);

owner.get('/overview', async (_req, res) => {
  const { rows } = await pool.query(
    `SELECT
       (SELECT COUNT(*) FROM requests WHERE status = 'nouveau')::int AS nouvelles,
       (SELECT COUNT(*) FROM requests WHERE type = 'meeting' AND status <> 'traite')::int AS rendez_vous,
       (SELECT COUNT(*) FROM requests WHERE priority = 'haute' AND status <> 'traite')::int AS prioritaires,
       (SELECT COUNT(*) FROM conversations WHERE seen = FALSE)::int AS conversations_non_lues,
       (SELECT COUNT(*) FROM conversations)::int AS conversations,
       (SELECT COUNT(*) FROM agents)::int AS agents`
  );
  res.json({ ...rows[0], ai: isConfigured() });
});

owner.get('/requests', async (_req, res) => {
  const { rows } = await pool.query('SELECT * FROM requests ORDER BY created_at DESC LIMIT 300');
  res.json(rows);
});

owner.patch('/requests/:id', async (req, res) => {
  const status = (req.body || {}).status;
  if (!['nouveau', 'en_cours', 'traite'].includes(status)) return res.status(400).json({ error: 'Statut invalide' });
  await pool.query('UPDATE requests SET status = $1 WHERE id = $2', [status, Number(req.params.id)]);
  res.json({ ok: true });
});

owner.get('/conversations', async (_req, res) => {
  const { rows } = await pool.query(
    `SELECT id, visitor, email, request_id, seen, created_at, updated_at,
            (SELECT COUNT(*) FROM jsonb_array_elements(messages) m WHERE m->>'role' = 'user')::int AS questions,
            (SELECT m->>'content' FROM jsonb_array_elements(messages) m WHERE m->>'role' = 'user' LIMIT 1) AS first_question
     FROM conversations ORDER BY updated_at DESC LIMIT 200`
  );
  res.json(rows);
});

owner.get('/conversations/:id', async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM conversations WHERE id = $1', [String(req.params.id)]);
  if (!rows[0]) return res.status(404).json({ error: 'Conversation introuvable' });
  await pool.query('UPDATE conversations SET seen = TRUE WHERE id = $1', [rows[0].id]);
  res.json(rows[0]);
});

owner.get('/brief', async (_req, res) => res.json(await getBrief()));

owner.put('/brief', async (req, res) => {
  const b = req.body || {};
  const data = { actif: b.actif !== false };
  for (const [k, max] of Object.entries(BRIEF_FIELDS)) data[k] = clean(b[k], max);
  if (!data.accueil) data.accueil = profile.defaultBrief.accueil;
  await pool.query(
    `INSERT INTO assistant_brief (id, data, updated_at) VALUES (1, $1::jsonb, NOW())
     ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
    [JSON.stringify(data)]
  );
  res.json(await getBrief());
});

// Tester l'agent avec le briefing en cours d'édition (rien n'est enregistré)
owner.post('/brief/test', aiLimiter, async (req, res) => {
  const b = req.body || {};
  const history = sanitizeHistory(b.messages);
  if (!history.length) return res.status(400).json({ error: 'Message vide' });
  if (!isConfigured()) return res.json({ reply: 'Clé Groq manquante : ajoutez GROQ_API_KEY dans .env pour tester.' });
  const brief = { ...profile.defaultBrief };
  for (const [k, max] of Object.entries(BRIEF_FIELDS)) if (typeof b.brief?.[k] === 'string') brief[k] = clean(b.brief[k], max);
  try {
    const { reply } = await runAssistant(history, { allowTools: false, conversationId: null, brief });
    res.json({ reply });
  } catch (err) {
    console.error(err.message);
    res.status(502).json({ error: "L'assistant ne répond pas pour le moment." });
  }
});

owner.get('/agents', async (_req, res) => {
  const { rows } = await pool.query('SELECT * FROM agents ORDER BY created_at DESC');
  res.json(rows);
});

owner.delete('/agents/:id', async (req, res) => {
  await pool.query('DELETE FROM agents WHERE id = $1', [Number(req.params.id)]);
  res.json({ ok: true });
});

app.use('/api/owner', owner);

// Gestion d'erreurs globale
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Erreur serveur' });
});

// Mode local (sans Docker ni Nginx) : Express sert aussi le site
const FRONTEND = path.join(__dirname, '..', '..', 'frontend');
if (LOCAL_MODE && fs.existsSync(FRONTEND)) {
  app.use(express.static(FRONTEND, { extensions: ['html'] }));
}

const PORT = process.env.PORT || 3000;
waitForDb()
  .then(() =>
    app.listen(PORT, () => {
      console.log(`🚀 API prête sur le port ${PORT}`);
      if (LOCAL_MODE) {
        console.log(`🌐 Site          : http://localhost:${PORT}`);
        console.log(`🔐 Mon espace    : http://localhost:${PORT}/espace.html`);
        console.log(`🤖 Assistant     : ${isConfigured() ? 'Groq activé' : 'clé Groq manquante dans .env'}`);
        if (!auth.ownerConfigured()) console.log('⚠️  Espace privé : renseignez OWNER_EMAIL et OWNER_PASSWORD dans .env');
      }
    })
  )
  .catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
