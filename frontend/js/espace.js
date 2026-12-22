// ===== Espace privé de Younes =====
(function () {
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  };
  const fmtDate = (d) => new Date(d).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const TYPE_LABEL = { meeting: 'Rendez-vous', projet: 'Projet', partenariat: 'Partenariat', autre: 'Autre' };
  const STATUS_LABEL = { nouveau: 'Nouvelle', en_cours: 'En cours', traite: 'Traitée' };

  let requests = [];
  let conversations = [];
  let currentReq = null;
  let currentConv = null;

  // ---------- Session ----------
  async function start() {
    const me = await API('/auth/me').catch(() => ({ connected: false }));
    if (me.connected) showDash();
    else showLogin();
  }

  function showLogin() {
    $('dashView').hidden = true;
    $('loginView').hidden = false;
    $('loginEmail').focus();
  }

  async function showDash() {
    $('loginView').hidden = true;
    $('dashView').hidden = false;
    await Promise.all([loadOverview(), loadRequests(), loadConversations()]);
    switchView(location.hash.slice(1) || 'requests');
  }

  $('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = $('loginMsg');
    msg.textContent = '';
    try {
      await API('/auth/login', { method: 'POST', body: JSON.stringify({ email: $('loginEmail').value, password: $('loginPassword').value }) });
      $('loginPassword').value = '';
      showDash();
    } catch (err) {
      msg.textContent = err.message;
    }
  });

  $('logoutBtn').addEventListener('click', async () => {
    await API('/auth/logout', { method: 'POST' }).catch(() => {});
    location.hash = '';
    showLogin();
  });

  // Toute réponse 401 renvoie vers la connexion
  async function owner(path, options) {
    try {
      return await API('/owner' + path, options);
    } catch (err) {
      if (err.status === 401) showLogin();
      throw err;
    }
  }

  // ---------- Onglets ----------
  const VIEWS = ['requests', 'conversations', 'brief', 'agents'];
  function switchView(name) {
    if (!VIEWS.includes(name)) name = 'requests';
    document.querySelectorAll('.dash-tabs button').forEach((b) => b.setAttribute('aria-selected', b.dataset.view === name));
    VIEWS.forEach((v) => ($('view-' + v).hidden = v !== name));
    if (location.hash.slice(1) !== name) history.replaceState(null, '', '#' + name);
    if (name === 'brief') loadBrief();
    if (name === 'agents') loadAgents();
    if (name === 'conversations') loadConversations();
    if (name === 'requests') loadRequests();
  }
  document.querySelectorAll('.dash-tabs button').forEach((b) => b.addEventListener('click', () => switchView(b.dataset.view)));

  // ---------- Résumé ----------
  async function loadOverview() {
    const o = await owner('/overview');
    $('ovNew').textContent = o.nouvelles;
    $('ovMeet').textContent = o.rendez_vous;
    $('ovPrio').textContent = o.prioritaires;
    $('ovConv').textContent = o.conversations_non_lues;
    $('badgeRequests').textContent = o.nouvelles || '';
    $('badgeConv').textContent = o.conversations_non_lues || '';
    $('aiStatus').textContent = o.ai ? 'Assistant connecté à Groq' : 'Assistant inactif : clé Groq manquante';
  }
  setInterval(() => { if (!$('dashView').hidden) loadOverview().catch(() => {}); }, 30000);

  // ---------- Demandes ----------
  async function loadRequests() {
    requests = await owner('/requests');
    renderRequests();
  }

  function renderRequests() {
    const f = $('reqFilter').value;
    const rows = requests.filter((r) => (f === 'open' ? r.status !== 'traite' : !f || r.status === f));
    const list = $('reqList');
    list.innerHTML = '';
    if (!rows.length) {
      list.append(el('li', 'empty', f === 'open' ? 'Aucune demande à traiter. Les nouvelles demandes du formulaire et de l’assistant arrivent ici.' : 'Aucune demande dans cette catégorie.'));
      return;
    }
    rows.forEach((r) => {
      const li = el('li');
      const b = el('button', currentReq?.id === r.id ? 'active' : '');
      if (r.status === 'nouveau') b.classList.add('unread');
      const top = el('span', 'top');
      top.append(el('b', '', r.name), el('time', '', fmtDate(r.created_at)));
      const sub = el('span', 'sub', [r.company, r.subject || r.message].filter(Boolean).join(' : '));
      b.append(top, sub, tagsFor(r));
      b.addEventListener('click', () => openRequest(r.id));
      li.append(b);
      list.append(li);
    });
  }
  $('reqFilter').addEventListener('change', renderRequests);

  function tagsFor(r) {
    const t = el('span', 'tags');
    t.append(el('span', 'tag' + (r.type === 'meeting' ? ' meeting' : ''), TYPE_LABEL[r.type] || r.type));
    if (r.priority === 'haute') t.append(el('span', 'tag prio', 'Prioritaire'));
    t.append(el('span', 'tag' + (r.status === 'traite' ? ' done' : ''), STATUS_LABEL[r.status] || r.status));
    t.append(el('span', 'tag', r.source === 'assistant' ? 'Via l’assistant' : 'Via le formulaire'));
    return t;
  }

  function openRequest(id) {
    const r = requests.find((x) => x.id === id);
    if (!r) return;
    currentReq = r;
    renderRequests();
    const d = $('reqDetail');
    d.innerHTML = '';
    d.append(el('h2', '', r.subject || TYPE_LABEL[r.type] || 'Demande'));
    d.append(el('p', 'meta', `Reçue le ${new Date(r.created_at).toLocaleString('fr-FR', { dateStyle: 'full', timeStyle: 'short' })}`));
    d.append(tagsFor(r));
    const dl = el('dl');
    const add = (k, v) => { if (v) dl.append(el('dt', '', k), el('dd', '', v)); };
    add('Nom', r.name);
    add('E-mail', r.email);
    add('Entreprise', r.company);
    add('Secteur', r.sector);
    add('Créneau souhaité', r.preferred_date);
    d.append(dl);
    if (r.message) d.append(el('div', 'message', r.message));

    const actions = el('div', 'detail-actions');
    const mail = el('a', 'btn btn-primary btn-sm', 'Répondre par e-mail');
    mail.href = `mailto:${encodeURIComponent(r.email)}?subject=${encodeURIComponent('Re : ' + (r.subject || 'votre demande'))}&body=${encodeURIComponent(`Bonjour ${r.name},\n\n`)}`;
    actions.append(mail);
    const group = el('span', 'status-group');
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', 'Statut');
    Object.entries(STATUS_LABEL).forEach(([k, label]) => {
      const b = el('button', '', label);
      b.type = 'button';
      b.setAttribute('aria-pressed', r.status === k);
      b.addEventListener('click', async () => {
        await owner('/requests/' + r.id, { method: 'PATCH', body: JSON.stringify({ status: k }) });
        r.status = k;
        openRequest(r.id);
        loadOverview();
      });
      group.append(b);
    });
    actions.append(group);
    if (r.conversation_id) {
      const c = el('button', 'btn btn-ghost btn-sm', 'Lire la conversation');
      c.type = 'button';
      c.addEventListener('click', () => { switchView('conversations'); openConversation(r.conversation_id); });
      actions.append(c);
    }
    d.append(actions);
  }

  // ---------- Conversations ----------
  async function loadConversations() {
    conversations = await owner('/conversations');
    const list = $('convList');
    list.innerHTML = '';
    if (!conversations.length) {
      list.append(el('li', 'empty', 'Aucune conversation pour le moment. Chaque échange entre un visiteur et votre assistant apparaîtra ici.'));
      return;
    }
    conversations.forEach((c) => {
      const li = el('li');
      const b = el('button', currentConv === c.id ? 'active' : '');
      if (!c.seen) b.classList.add('unread');
      const top = el('span', 'top');
      top.append(el('b', '', c.visitor || 'Visiteur anonyme'), el('time', '', fmtDate(c.updated_at)));
      b.append(top, el('span', 'sub', c.first_question || '(aucune question)'));
      const t = el('span', 'tags');
      t.append(el('span', 'tag', c.questions > 1 ? `${c.questions} messages du visiteur` : '1 message du visiteur'));
      if (c.request_id) t.append(el('span', 'tag prio', 'Demande transmise'));
      b.append(t);
      b.addEventListener('click', () => openConversation(c.id));
      li.append(b);
      list.append(li);
    });
  }

  async function openConversation(id) {
    currentConv = id;
    const c = await owner('/conversations/' + encodeURIComponent(id));
    const d = $('convDetail');
    d.innerHTML = '';
    d.append(el('h2', '', c.visitor || 'Visiteur anonyme'));
    d.append(el('p', 'meta', [c.email, `commencée le ${new Date(c.created_at).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' })}`].filter(Boolean).join(', ')));
    const tr = el('div', 'transcript');
    (c.messages || []).forEach((m) => addMsg(tr, m.content, m.role === 'user' ? 'user' : 'bot'));
    d.append(tr);
    if (c.request_id) {
      const a = el('div', 'detail-actions');
      a.style.marginTop = '1.2rem';
      const b = el('button', 'btn btn-primary btn-sm', 'Voir la demande transmise');
      b.type = 'button';
      b.addEventListener('click', async () => { switchView('requests'); await loadRequests(); $('reqFilter').value = ''; renderRequests(); openRequest(c.request_id); });
      a.append(b);
      d.append(a);
    }
    loadConversations();
    loadOverview();
  }

  // ---------- Briefing ----------
  const briefForm = $('briefForm');
  async function loadBrief() {
    const { data, updated_at } = await owner('/brief');
    for (const [k, v] of Object.entries(data)) if (briefForm[k]) briefForm[k].value = v;
    $('briefActive').checked = data.actif !== false;
    $('briefMsg').className = 'form-msg muted';
    $('briefMsg').textContent = updated_at ? `Dernier enregistrement : ${new Date(updated_at).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' })}` : 'Briefing par défaut, jamais modifié.';
  }
  const briefData = () => ({ ...Object.fromEntries(new FormData(briefForm)), actif: $('briefActive').checked });

  briefForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = $('briefMsg');
    try {
      await owner('/brief', { method: 'PUT', body: JSON.stringify(briefData()) });
      msg.className = 'form-msg ok';
      msg.textContent = 'Briefing enregistré. Votre assistant l’applique dès maintenant.';
    } catch (err) {
      msg.className = 'form-msg err';
      msg.textContent = err.message;
    }
  });

  const testHistory = [];
  $('testForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = $('testText').value.trim();
    if (!text) return;
    $('testText').value = '';
    const body = $('testBody');
    addMsg(body, text, 'user');
    testHistory.push({ role: 'user', content: text });
    const t = addTyping(body);
    try {
      const r = await owner('/brief/test', { method: 'POST', body: JSON.stringify({ messages: testHistory, brief: briefData() }) });
      t.remove();
      addMsg(body, r.reply, 'bot');
      testHistory.push({ role: 'assistant', content: r.reply });
    } catch (err) {
      t.remove();
      addMsg(body, err.message, 'sys');
    }
  });

  // ---------- Agents ----------
  async function loadAgents() {
    const agents = await owner('/agents');
    const tb = $('agentRows');
    tb.innerHTML = '';
    if (!agents.length) {
      const tr = el('tr');
      const td = el('td', 'muted', 'Aucun agent créé.');
      td.colSpan = 6;
      tr.append(td);
      tb.append(tr);
      return;
    }
    agents.forEach((a) => {
      const tr = el('tr');
      tr.append(el('td', '', a.name), el('td', '', a.role), el('td', 'prompt', a.system_prompt), el('td', '', String(a.runs)), el('td', '', fmtDate(a.created_at)));
      const td = el('td');
      const del = el('button', 'btn btn-danger btn-sm', 'Supprimer');
      del.type = 'button';
      del.addEventListener('click', async () => {
        if (!confirm(`Supprimer définitivement l’agent « ${a.name} » ?`)) return;
        await owner('/agents/' + a.id, { method: 'DELETE' });
        loadAgents();
        loadOverview();
      });
      td.append(del);
      tr.append(td);
      tb.append(tr);
    });
  }

  start();
})();
