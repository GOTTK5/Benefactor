const LABELS = {
  student: 'Student', working: 'Working', job_seeking: 'Job seeking', other: 'Other',
  college: 'College', postgraduate: 'Postgraduate', fresher: 'Fresher', career_change: 'Career change',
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
  detSel.innerHTML = details.map((d) => `<option value="${d}">${label(d)}</option>`).join('');
  document.getElementById('occ-detail-label').hidden = details.length === 0;
  detSel.required = details.length > 0;
}
fetch('/api/auth/meta/occupations').then((r) => r.json()).then((data) => {
  occupations = data;
  catSel.innerHTML = Object.keys(data).map((c) => `<option value="${c}">${label(c)}</option>`).join('');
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
