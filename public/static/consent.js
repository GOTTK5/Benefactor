document.getElementById('consent-form').onsubmit = async (e) => {
  e.preventDefault();
  const err = document.getElementById('consent-error');
  err.textContent = '';
  if (!document.getElementById('agree').checked) { err.textContent = "Tick the box first, or choose 'Not now' if you'd rather not start yet."; return; }
  const res = await fetch('/api/auth/consent', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agree: true }) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { err.textContent = data.error || 'Something went wrong'; return; }
  location.href = data.redirect;
};
document.getElementById('decline').onclick = async () => {
  const r = await fetch('/api/auth/logout', { method: 'POST' });
  location.href = (await r.json()).redirect || '/login';
};
