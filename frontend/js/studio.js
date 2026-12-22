// ===== Agent Studio : créer, lister et tester des agents IA =====
(function () {
  const form = document.getElementById('agentForm');
  if (!form) return;
  const list = document.getElementById('agentList');
  const tempOut = document.getElementById('tempOut');
  const body = document.getElementById('consoleBody');
  const cForm = document.getElementById('consoleForm');
  const cText = document.getElementById('consoleText');
  const cSend = document.getElementById('consoleSend');
  const cAgent = document.getElementById('consoleAgent');

  let agents = [];
  let current = null;
  let history = [];

  const TEMPLATES = {
    support: { name: 'Nova', role: 'Service client', description: 'Répond aux clients et passe la main à un conseiller si besoin.', tone: 'chaleureux', temperature: 0.4,
      system_prompt: "Tu réponds aux clients d'une boutique en ligne. Réponses courtes et claires. Si la demande est ambiguë, pose une question. Si tu ne peux pas résoudre le problème, propose de transférer à un conseiller." },
    sales: { name: 'Orion', role: 'Commercial', description: 'Qualifie les prospects et propose un rendez-vous.', tone: 'dynamique', temperature: 0.7,
      system_prompt: "Tu qualifies les prospects : besoin, budget, délai, décideur. Une question à la fois. Quand tu as les réponses, propose un rendez-vous de 30 minutes." },
    research: { name: 'Atlas', role: 'Analyste', description: 'Analyse une question et donne des recommandations.', tone: 'professionnel', temperature: 0.5,
      system_prompt: "Tu es analyste. Structure toujours ta réponse en trois parties : contexte, analyse, trois recommandations concrètes. Signale tes hypothèses." },
    planner: { name: 'Chronos', role: 'Planification', description: 'Transforme un objectif en plan d’action.', tone: 'concis', temperature: 0.3,
      system_prompt: "Transforme l'objectif de l'utilisateur en plan d'action : étapes numérotées, responsable, durée estimée, principal risque." },
  };
  const COLORS = ['#5546d6', '#2e2580', '#1f7a4d', '#b3401e', '#17142e', '#7a5c00'];

  form.temperature.addEventListener('input', () => (tempOut.textContent = form.temperature.value));
  document.getElementById('templates').addEventListener('click', (e) => {
    const t = TEMPLATES[e.target.dataset.tpl];
    if (!t) return;
    for (const [k, v] of Object.entries(t)) if (form[k]) form[k].value = v;
    tempOut.textContent = t.temperature;
  });

  async function load() {
    try {
      agents = await API('/agents');
      render();
    } catch {
      list.innerHTML = '<p class="muted">Le serveur ne répond pas. Vérifiez qu’il est bien lancé.</p>';
    }
  }

  function render() {
    list.innerHTML = '';
    if (!agents.length) {
      list.innerHTML = '<p class="muted">Aucun agent pour l’instant. Créez le premier.</p>';
      return;
    }
    agents.forEach((a) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'agent-item' + (current?.id === a.id ? ' active' : '');
      btn.innerHTML = '<span class="avatar"></span><span><b></b><small></small></span>';
      const av = btn.querySelector('.avatar');
      av.style.background = COLORS[a.id % COLORS.length];
      av.textContent = a.name.charAt(0).toUpperCase();
      btn.querySelector('b').textContent = a.name;
      btn.querySelector('small').textContent = a.role;
      btn.addEventListener('click', () => select(a));
      list.appendChild(btn);
    });
  }

  function select(a) {
    current = a;
    history = [];
    cAgent.textContent = a.name;
    body.innerHTML = '';
    const hello = `Bonjour, je suis ${a.name}. ${a.description || ''}`.trim();
    addMsg(body, hello, 'bot');
    cText.disabled = cSend.disabled = false;
    cText.focus();
    render();
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = document.getElementById('agentMsg');
    const btn = form.querySelector('button[type=submit]');
    btn.disabled = true;
    try {
      const agent = await API('/agents', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(form))) });
      agents.unshift(agent);
      msg.className = 'form-msg ok';
      msg.textContent = `${agent.name} est prêt. Parlez-lui à droite.`;
      form.reset();
      tempOut.textContent = '0.7';
      select(agent);
    } catch (err) {
      msg.className = 'form-msg err';
      msg.textContent = err.message;
    } finally {
      btn.disabled = false;
    }
  });

  cForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = cText.value.trim();
    if (!text || !current) return;
    cText.value = '';
    addMsg(body, text, 'user');
    history.push({ role: 'user', content: text });
    const t = addTyping(body);
    cSend.disabled = true;
    try {
      const r = await API(`/agents/${current.id}/chat`, { method: 'POST', body: JSON.stringify({ messages: history }) });
      t.remove();
      addMsg(body, r.reply, 'bot');
      history.push({ role: 'assistant', content: r.reply });
    } catch (err) {
      t.remove();
      addMsg(body, err.message, 'sys');
    } finally {
      cSend.disabled = false;
      cText.focus();
    }
  });

  load();
})();
