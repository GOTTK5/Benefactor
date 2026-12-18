// Shared page frame: header with navigation, plus small helpers used by every page.
// Load this first on every logged-in page: <header class="app-header" data-nav="learner|coach" data-active="..."></header>

const SCENARIO_LABELS = { study: 'Study', work: 'Work', relationship: 'Relationships', money: 'Money', other: 'Something else' };
const SCENARIO_COLORS = { study: '#6366f1', work: '#0d9488', relationship: '#e11d48', money: '#d97706', other: '#6b7280' };

// Small line icons (24px grid). Static strings only; never built from user text.
const ICONS = {
  clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 19V5M4 19h16"/><path d="M8 15l4-4 3 3 5-6"/></svg>',
  link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>',
  person: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/></svg>',
  history: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 8v4l3 2"/></svg>',
  eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  mask: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 7c3-2 15-2 18 0 0 7-4 11-9 11S3 14 3 7z"/><path d="M8 11h.01M16 11h.01"/></svg>',
  chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M21 12a8 8 0 0 1-11.5 7.2L4 21l1.8-5.5A8 8 0 1 1 21 12z"/><path d="M5 5l14 14"/></svg>',
  spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/></svg>',
  lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
  heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11z"/></svg>',
  pen: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>',
  sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4 12H2M22 12h-2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/></svg>',
};

function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function iconEl(name, className = 'icon') {
  const span = document.createElement('span');
  span.className = className;
  span.innerHTML = ICONS[name] || ''; // static strings from ICONS only
  return span;
}

function waitingTime(createdAt) {
  const mins = Math.max(0, Math.floor((Date.now() - new Date(createdAt)) / 60000));
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} h ${mins % 60} min`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? '' : 's'}`;
}

// Short label for the round avatar: "104" for B-104, "A1" for A-1.
function avatarText(alias) {
  const s = String(alias || '');
  const tail = s.split('-').pop();
  return s.replace('-', '').length <= 3 ? s.replace('-', '') : tail.slice(0, 3);
}

function niceDate(d) {
  return new Date(d).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
}

function scenarioTag(type) {
  const tag = el('span', null, 'tag');
  const dot = el('span', null, 'tag-dot');
  dot.style.background = SCENARIO_COLORS[type] || '#6b7280';
  tag.append(dot, document.createTextNode(SCENARIO_LABELS[type] || type));
  return tag;
}

// Status pill for the learner's view of an entry.
function learnerPill(status, round = 1) {
  const map = {
    waiting: ['pill-wait', 'With your coach'],
    question_sent: ['pill-turn', round > 1 ? 'Your turn: follow-up' : 'Your turn'],
    rewritten: ['pill-wait', 'With your coach'],
    scored: ['pill-done', 'Done'],
    safety_stop: ['pill-paused', 'Paused'],
  };
  const [cls, text] = map[status] || ['pill-wait', status];
  return el('span', text, `pill ${cls}`);
}

async function api(method, url, body) {
  const res = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const out = await res.json().catch(() => ({}));
  if (res.status === 403 && out.redirect) { location.href = out.redirect; throw new Error('Redirecting…'); }
  if (!res.ok) throw new Error(out.error || 'Something went wrong. Please try again.');
  return out;
}

// ---------- Header ----------
(function buildHeader() {
  const header = document.querySelector('header.app-header');
  if (!header) return;
  const role = header.dataset.nav;
  const active = header.dataset.active;
  const links = role === 'coach'
    ? [['queue', '/coach', 'Queue'], ['learners', '/coach/learners', 'Learners']]
    : [['home', '/learner', 'Home'], ['write', '/learner/write', 'Write a thought'], ['progress', '/learner/progress', 'Your progress'], ['help', '/learner/safety', 'Get help now']];

  const bar = el('div', null, 'bar');
  const brand = el('a', null, 'brand');
  brand.href = role === 'coach' ? '/coach' : '/learner';
  const logo = document.createElement('img');
  logo.src = '/static/img/logo.svg';
  logo.alt = '';
  const name = el('span', 'Benefactor');
  name.append(el('small', 'Clearer thinking, one question at a time'));
  brand.append(logo, name);

  const nav = el('nav', null, 'nav');
  for (const [key, href, label] of links) {
    const a = el('a', label);
    a.href = href;
    if (key === active) a.classList.add('active');
    if (key === 'help') a.classList.add('help');
    nav.append(a);
  }

  const chip = el('div', null, 'user-chip');
  const avatar = el('span', '…', 'avatar');
  const who = el('span', '');
  const out = el('button', 'Log out', 'btn btn-ghost btn-sm');
  out.type = 'button';
  out.onclick = async () => {
    const r = await fetch('/api/auth/logout', { method: 'POST' });
    location.href = (await r.json().catch(() => ({}))).redirect || '/login';
  };
  chip.append(avatar, who, out);
  bar.append(brand, nav, chip);
  header.append(bar);

  fetch('/api/auth/me').then((r) => (r.ok ? r.json() : Promise.reject())).then(({ user }) => {
    avatar.textContent = avatarText(user.alias);
    who.textContent = user.alias;
    who.append(el('span', user.role === 'coach' ? 'Coach' : 'Learner', 'role'));
    window.CURRENT_USER = user;
    document.dispatchEvent(new CustomEvent('user-ready', { detail: user }));
  }).catch(() => { location.href = '/login'; });
})();
