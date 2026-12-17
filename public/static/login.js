const LABELS = {
  student: 'Studying', working: 'Working', job_seeking: 'Looking for work', other: 'Something else',
  college: 'College', postgraduate: 'Postgraduate', fresher: 'First job (fresher)', career_change: 'Changing career',
  IT: 'IT', healthcare: 'Healthcare', education: 'Education', business: 'Business', government: 'Government',
};
const label = (v) => LABELS[v] || v;

async function post(url, body) {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong');
  return data;
}

function showTab(which) {
  const login = which === 'login';
  document.getElementById('login-panel').hidden = !login;
  document.getElementById('signup-panel').hidden = login;
  document.getElementById('tab-login').setAttribute('aria-selected', String(login));
  document.getElementById('tab-signup').setAttribute('aria-selected', String(!login));
}
document.getElementById('tab-login').onclick = () => showTab('login');
document.getElementById('tab-signup').onclick = () => showTab('signup');

document.getElementById('login-form').onsubmit = async (e) => {
  e.preventDefault();
  const err = document.getElementById('login-error');
  err.textContent = '';
  try {
    const data = await post('/api/auth/login', Object.fromEntries(new FormData(e.target)));
    location.href = data.redirect;
  } catch (ex) { err.textContent = ex.message; }
};

// Occupation dropdowns come from the server's fixed lists.
let occupations = {};
const catSel = document.getElementById('occ-category');
const detSel = document.getElementById('occ-detail');
function fillDetails() {
  const details = occupations[catSel.value] || [];
  detSel.replaceChildren(...details.map((d) => { const o = document.createElement('option'); o.value = d; o.textContent = label(d); return o; }));
  document.getElementById('occ-detail-label').hidden = details.length === 0;
  detSel.required = details.length > 0;
}
fetch('/api/auth/meta/occupations').then((r) => r.json()).then((data) => {
  occupations = data;
  catSel.replaceChildren(...Object.keys(data).map((c) => { const o = document.createElement('option'); o.value = c; o.textContent = label(c); return o; }));
  fillDetails();
});
catSel.onchange = fillDetails;

document.getElementById('signup-form').onsubmit = async (e) => {
  e.preventDefault();
  const err = document.getElementById('signup-error');
  err.textContent = '';
  const body = Object.fromEntries(new FormData(e.target));
  body.age = Number(body.age);
  if (document.getElementById('occ-detail-label').hidden) body.occupationDetail = null;
  try {
    const data = await post('/api/auth/signup', body);
    location.href = data.redirect;
  } catch (ex) { err.textContent = ex.message; }
};
