const form = document.getElementById('write-form');
form.onsubmit = async (e) => {
  e.preventDefault();
  const err = document.getElementById('write-error');
  const btn = form.querySelector('button');
  err.textContent = '';
  btn.disabled = true;
  try {
    const res = await fetch('/api/entries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.fromEntries(new FormData(form))),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Could not save your entry');
    location.href = data.redirect;
  } catch (ex) {
    err.textContent = ex.message;
    btn.disabled = false;
  }
};
