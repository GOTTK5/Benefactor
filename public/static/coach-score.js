const entryId = location.pathname.split('/').pop();
const base = `/api/coach/entries/${entryId}/scores`;
const $ = (id) => document.getElementById(id);
const CHECKS = [
  ['namedTrap', 'Notices their own thinking pattern', 'In any words, e.g. "I\'m assuming the worst".'],
  ['bothSides', 'Looks at evidence on both sides', 'What supports the worry, and at least one real fact against it. Also counts if they honestly looked for the other side, found nothing, and still don\'t treat the worry as certain.'],
  ['balanced', 'Ends with a balanced thought', 'Realistic: not the original extreme, not fake-positive. Accepting the worry may be true and naming one thing they can do about it also counts.'],
];

function renderChecks(draftType, score) {
  const box = $(`${draftType}-checks`);
  box.replaceChildren();
  const current = score.corrected || score.ai;
  for (const [key, label, explain] of CHECKS) {
    const row = el('label', null, 'check');
    const input = el('input');
    input.type = 'checkbox';
    input.name = `${draftType}.${key}`;
    input.checked = current[key] === 1;
    const text = el('div');
    const what = el('div', label, 'what');
    const mark = el('span', '', 'ai-mark');
    what.append(mark);
    text.append(what, el('div', score.reasons[key] || explain, 'why'));
    const sync = () => {
      const changed = (input.checked ? 1 : 0) !== score.ai[key];
      row.classList.toggle('changed', changed);
      mark.textContent = changed ? `AI said ${score.ai[key] ? 'yes' : 'no'}, you changed it` : `AI: ${score.ai[key] ? 'yes' : 'no'}`;
      updateTotal(draftType);
    };
    input.onchange = sync;
    row.append(input, text);
    box.append(row);
    sync();
  }
}

function updateTotal(draftType) {
  const n = CHECKS.filter(([k]) => document.querySelector(`[name="${draftType}.${k}"]`)?.checked).length;
  $(`${draftType}-total`).replaceChildren(document.createTextNode(String(n)), el('small', ' / 3'));
}

function render(d) {
  $('alias').textContent = d.learnerAlias;
  const n = d.roundsUsed;
  $('rounds-count').textContent = `${n} question${n === 1 ? '' : 's'} you asked`;
  $('final-sub').textContent = `Their final version, after ${n} question${n === 1 ? '' : 's'} from you.`;
  roundsTimeline($('timeline'), { thoughtText: d.first.thoughtText, reasonsText: d.first.reasonsText, history: d.history || [] });
  $('first-text').textContent = `${d.first.thoughtText}\n\n${d.first.reasonsText}`;
  $('rewrite-text').textContent = d.rewrite.text;
  renderChecks('first', d.first.score);
  renderChecks('rewrite', d.rewrite.score);
  const confirmed = d.first.score.coachConfirmed && d.rewrite.score.coachConfirmed;
  $('confirm').textContent = confirmed ? 'Update scores' : 'Confirm scores';
  $('saved').textContent = confirmed ? `✓ Confirmed${d.first.score.corrected || d.rewrite.score.corrected ? ', with your corrections' : ''}.` : '';
  $('score').hidden = false;
}

async function load() {
  $('load-error').textContent = '';
  $('retry-box').hidden = true;
  let d = await api('GET', base);
  if (!d.first.score || !d.rewrite.score) {
    $('scoring').hidden = false;
    try { await api('POST', base); } finally { $('scoring').hidden = true; }
    d = await api('GET', base);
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
    const out = await api('PUT', base, body);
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
