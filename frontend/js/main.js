// ===== Utilitaires partagés =====
window.API = async function (path, options = {}) {
  const res = await fetch('/api' + path, {
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  let data = {};
  try { data = await res.json(); } catch { /* réponse vide */ }
  if (!res.ok) {
    const err = new Error(data.error || `Erreur ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return data;
};

window.addMsg = function (container, text, who = 'bot') {
  const el = document.createElement('div');
  el.className = 'msg ' + who;
  el.textContent = text; // textContent : protection XSS
  container.appendChild(el);
  container.scrollTop = container.scrollHeight;
  return el;
};

window.addTyping = function (container) {
  const el = document.createElement('div');
  el.className = 'msg bot';
  el.setAttribute('aria-label', 'Réponse en cours');
  el.innerHTML = '<span class="typing"><span></span><span></span><span></span></span>';
  container.appendChild(el);
  container.scrollTop = container.scrollHeight;
  return el;
};

// ===== Menu mobile =====
const menuBtn = document.getElementById('menuBtn');
const navLinks = document.getElementById('navLinks');
menuBtn?.addEventListener('click', () => {
  const open = navLinks.classList.toggle('open');
  menuBtn.setAttribute('aria-expanded', open);
});
navLinks?.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => {
  navLinks.classList.remove('open');
  menuBtn.setAttribute('aria-expanded', 'false');
}));
const year = document.getElementById('year');
if (year) year.textContent = new Date().getFullYear();

// ===== Barre de navigation opaque après le haut de page =====
const navEl = document.getElementById('nav');
if (navEl) {
  const onNav = () => navEl.classList.toggle('solid', scrollY > 40);
  addEventListener('scroll', onNav, { passive: true });
  onNav();
}

// ===== Simulateur « Un agent au travail » =====
(function simulator() {
  const tabs = document.getElementById('simTabs');
  const select = document.getElementById('sectorSelect');
  if (!window.SECTORS) return;

  SECTORS.forEach((s) => {
    const o = document.createElement('option');
    o.value = s.name;
    o.textContent = s.name;
    select?.appendChild(o);
  });
  if (select) {
    const other = document.createElement('option');
    other.value = 'Autre';
    other.textContent = 'Autre secteur';
    select.appendChild(other);
  }
  if (!tabs) return;

  const $ = (id) => document.getElementById(id);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let timers = [];
  let current = 0;

  SECTORS.forEach((s, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'sim-tab';
    b.setAttribute('role', 'tab');
    b.textContent = s.name;
    b.addEventListener('click', () => play(i));
    tabs.appendChild(b);
  });

  function clearTimers() {
    timers.forEach(clearTimeout);
    timers = [];
  }

  function play(i) {
    clearTimers();
    current = i;
    const s = SECTORS[i];
    [...tabs.children].forEach((t, j) => t.setAttribute('aria-selected', j === i));
    $('simFrom').textContent = s.from;
    $('simSubject').textContent = s.subject;
    $('simBody').textContent = s.body;
    $('simGoal').textContent = s.goal;
    $('simResultTitle').textContent = 'En cours…';
    $('simResultText').textContent = "L'agent traite la demande.";
    $('simResultCard').classList.remove('done');
    const meta = $('simMeta');
    meta.innerHTML = '';
    s.meta.forEach(([k, v]) => {
      const d = document.createElement('div');
      d.innerHTML = '<span></span><b></b>';
      d.firstChild.textContent = k;
      d.lastChild.textContent = v;
      meta.appendChild(d);
    });
    if (select) select.value = s.name;

    const log = $('simLog');
    log.innerHTML = '';
    const step = reduce ? 0 : 950;
    let clockMs = 0;
    s.steps.forEach((st, k) => {
      timers.push(setTimeout(() => {
        clockMs += 600 + Math.round(Math.random() * 900);
        const li = document.createElement('li');
        const sec = (clockMs / 1000).toFixed(1).padStart(4, '0');
        li.innerHTML = `<time>+${sec}s</time><span class="ic run"></span><span class="txt"><span class="tool"></span></span>`;
        li.querySelector('.tool').textContent = st.tool;
        li.querySelector('.txt').append(document.createTextNode(st.text));
        log.appendChild(li);
        const ic = li.querySelector('.ic');
        const human = st.kind === 'human';
        if (human) li.classList.add('wait');
        timers.push(setTimeout(() => {
          ic.className = 'ic ' + (human ? 'human' : 'ok');
          ic.textContent = human ? '!' : '✓';
          if (human) {
            const tag = document.createElement('span');
            tag.className = 'tool';
            tag.style.color = 'var(--warn)';
            tag.textContent = ' · validé';
            li.querySelector('.txt').appendChild(tag);
          }
        }, reduce ? 0 : human ? 900 : 550));
      }, step * k));
    });
    timers.push(setTimeout(() => {
      $('simResultTitle').textContent = s.resultTitle;
      $('simResultText').textContent = s.resultText;
      $('simResultCard').classList.add('done');
    }, step * s.steps.length + (reduce ? 0 : 700)));
  }

  $('simReplay')?.addEventListener('click', () => play(current));
  // Lecture automatique quand la section devient visible
  const sec = document.getElementById('simulateur');
  let started = false;
  new IntersectionObserver((es) => {
    if (es[0].isIntersecting && !started) {
      started = true;
      play(current);
    }
  }, { threshold: 0.35 }).observe(sec);
  // État initial lisible même avant la lecture
  [...tabs.children][0].setAttribute('aria-selected', 'true');
  const s0 = SECTORS[0];
  $('simFrom').textContent = s0.from;
  $('simSubject').textContent = s0.subject;
  $('simBody').textContent = s0.body;
  $('simGoal').textContent = s0.goal;
})();

// ===== Formulaire de contact =====
const contactForm = document.getElementById('contactForm');
contactForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const msg = document.getElementById('contactMsg');
  const btn = contactForm.querySelector('button[type=submit]');
  const data = Object.fromEntries(new FormData(contactForm));
  if (data.preferred_date) data.preferred_date = new Date(data.preferred_date).toLocaleString('fr-FR', { dateStyle: 'full', timeStyle: 'short' });
  data.priority = data.type === 'meeting' || data.type === 'projet' ? 'haute' : 'normale';
  btn.disabled = true;
  try {
    await API('/contact', { method: 'POST', body: JSON.stringify(data) });
    msg.className = 'form-msg ok';
    msg.textContent = 'Demande envoyée. Je vous réponds par e-mail.';
    contactForm.reset();
  } catch (err) {
    msg.className = 'form-msg err';
    msg.textContent = err.message;
  } finally {
    btn.disabled = false;
  }
});
