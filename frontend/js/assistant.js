// ===== Assistant de Younes (Llama via Groq) =====
// Chaque conversation reçoit un identifiant : Younes la retrouve dans son espace privé.
(function () {
  const box = document.getElementById('assistant');
  const launch = document.getElementById('assistantLaunch');
  const body = document.getElementById('assistantBody');
  const form = document.getElementById('assistantForm');
  const input = document.getElementById('assistantText');
  const chips = document.getElementById('assistantChips');
  const closeBtn = document.getElementById('assistantClose');

  const store = {
    get: (k) => { try { return sessionStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { sessionStorage.setItem(k, v); } catch { /* stockage indisponible */ } },
  };
  let conversationId = store.get('yai-conv');
  if (!conversationId) {
    conversationId = (crypto.randomUUID ? crypto.randomUUID() : 'c' + Date.now() + Math.random().toString(16).slice(2, 10)).slice(0, 40);
    store.set('yai-conv', conversationId);
  }

  const history = [];
  let greeting = "Bonjour, je suis l'assistant de Younes Moustahsine. Que puis-je faire pour vous ?";
  let greeted = false;
  let busy = false;
  let touched = false;

  API('/assistant/config').then((c) => { if (c.greeting) greeting = c.greeting; }).catch(() => {});

  function greet() {
    if (greeted) return;
    greeted = true;
    addMsg(body, greeting, 'bot');
    history.push({ role: 'assistant', content: greeting });
  }
  function open() {
    touched = true;
    box.classList.add('open');
    launch.setAttribute('aria-expanded', 'true');
    greet();
    setTimeout(() => input.focus(), 200);
  }
  function close() {
    touched = true;
    box.classList.remove('open');
    launch.setAttribute('aria-expanded', 'false');
    launch.focus({ preventScroll: true });
  }

  launch.addEventListener('click', () => (box.classList.contains('open') ? close() : open()));
  closeBtn.addEventListener('click', close);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && box.classList.contains('open')) close(); });
  document.querySelectorAll('[data-open-assistant]').forEach((b) => b.addEventListener('click', open));

  // Après quelques secondes de visite, l'assistant se présente (une fois par session)
  if (!store.get('yai-assistant-shown')) {
    setTimeout(() => {
      if (touched) return;
      store.set('yai-assistant-shown', '1');
      if (window.innerWidth > 820) open();
    }, 4500);
  }

  async function send(text) {
    if (!text || busy) return;
    busy = true;
    chips.hidden = true;
    addMsg(body, text, 'user');
    history.push({ role: 'user', content: text });
    const t = addTyping(body);
    try {
      const r = await API('/assistant', { method: 'POST', body: JSON.stringify({ conversationId, messages: history }) });
      t.remove();
      addMsg(body, r.reply, 'bot');
      if (r.requestSaved) addMsg(body, 'Demande transmise à Younes', 'sys');
      history.push({ role: 'assistant', content: r.reply });
    } catch {
      t.remove();
      addMsg(body, "Je ne peux pas répondre pour le moment. Écrivez à Younes avec le formulaire « Parlons de votre projet ».", 'bot');
    } finally {
      busy = false;
    }
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = input.value.trim();
    input.value = '';
    send(text);
  });
  chips.addEventListener('click', (e) => { if (e.target.tagName === 'BUTTON') send(e.target.textContent); });
})();
