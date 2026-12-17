const form = document.getElementById('write-form');

// Live character counters
for (const c of document.querySelectorAll('.counter')) {
  const input = document.getElementById(c.dataset.for);
  const update = () => { c.textContent = input.value.length > 1500 ? `${input.value.length} / 2000` : ''; };
  input.addEventListener('input', update);
}

form.onsubmit = async (e) => {
  e.preventDefault();
  const err = document.getElementById('write-error');
  const btn = form.querySelector('button[type=submit]');
  err.textContent = '';
  const body = Object.fromEntries(new FormData(form));
  if (!body.scenarioType) { err.textContent = 'Pick what it is mostly about (step 3).'; return; }
  btn.disabled = true;
  btn.textContent = 'Sending…';
  try {
    const data = await api('POST', '/api/entries', body);
    location.href = data.redirect === '/learner' ? '/learner?sent=1' : data.redirect;
  } catch (ex) {
    err.textContent = ex.message;
    btn.disabled = false;
    btn.textContent = 'Send to my coach';
  }
};
