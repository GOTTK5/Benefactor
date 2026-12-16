const entryId = location.pathname.split('/').pop();
const api = `/api/coach/entries/${entryId}/scores`;
const $ = (id) => document.getElementById(id);
const CHECKS = [
  ['namedTrap', 'Notices own thinking pattern'],
  ['bothSides', 'Looks at evidence on both sides'],
  ['balanced', 'Ends with a balanced thought'],
];

async function call(method, body) {
  const res = await fetch(api, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(out.error || 'Something went wrong');
  return out;
}

// One block of 3 checkboxes for a draft, ticked from the coach's correction if any, else the AI.
function renderChecks(draftType, score) {
  const box = $(`${draftType}-checks`);
  box.replaceChildren();
  const current = score.corrected || score.ai;
  for (const [key, label] of CHECKS) {
    const row = el('div', null, 'check');
    const lab = el('label');
    const input = el('input');
    input.type = 'checkbox';
    input.name = `${draftType}.${key}`;
    input.checked = current[key] === 1;
    input.onchange = () => updateTotal(draftType);
    lab.append(input, document.createTextNode(` ${label}`));
    const ai = el('div', `AI: ${score.ai[key]} · ${score.reasons[key] || 'no reason given'}`, 'muted small');
    row.append(lab, ai);
    box.append(row);
  }
  const total = el('p', null, 'total');
  total.id = `${draftType}-total`;
  box.append(total);
  updateTotal(draftType);
}

function updateTotal(draftType) {
  const n = CHECKS.filter(([k]) => document.querySelector(`[name="${draftType}.${k}"]`).checked).length;
  $(`${draftType}-total`).textContent = `Total: ${n} / 3`;
}

function render(d) {
  $('alias').textContent = d.learnerAlias;
  $('meta').textContent = `${SCENARIO_LABELS[d.scenarioType] || d.scenarioType} · ${d.status === 'scored' ? 'scores confirmed' : 'scores to check'}`;
  $('trap').textContent = d.review ? d.review.trapLabel : '—';
  $('notice').textContent = d.review ? d.review.intendedNotice : '—';
  $('question').textContent = d.question || '—';
  $('first-text').textContent = `${d.first.thoughtText}\n\n${d.first.reasonsText}`;
  $('rewrite-text').textContent = d.rewrite.text;
  renderChecks('first', d.first.score);
  renderChecks('rewrite', d.rewrite.score);
  const confirmed = d.first.score.coachConfirmed && d.rewrite.score.coachConfirmed;
  $('confirm').textContent = confirmed ? 'Update scores' : 'Confirm scores';
  $('saved').textContent = confirmed ? `Confirmed${d.first.score.corrected || d.rewrite.score.corrected ? ' (with your corrections)' : ''}.` : '';
  $('score').hidden = false;
}

async function load() {
  $('load-error').textContent = '';
  $('retry-box').hidden = true;
  let d = await call('GET');
  if (!d.first.score || !d.rewrite.score) {
    $('scoring').hidden = false;
    try {
      await call('POST');
    } finally {
      $('scoring').hidden = true;
    }
    d = await call('GET');
  }
  render(d);
}

$('retry').onclick = () => load().catch(showLoadError);

$('score-form').onsubmit = async (e) => {
  e.preventDefault();
  $('save-error').textContent = '';
  const body = {};
  for (const draftType of ['first', 'rewrite']) {
    body[draftType] = {};
    for (const [key] of CHECKS) body[draftType][key] = document.querySelector(`[name="${draftType}.${key}"]`).checked ? 1 : 0;
  }
  try {
    const out = await call('PUT', body);
    location.href = out.redirect;
  } catch (ex) {
    $('save-error').textContent = ex.message;
  }
};

function showLoadError(ex) {
  $('load-error').textContent = ex.message;
  $('retry-box').hidden = false;
}

load().catch(showLoadError);
