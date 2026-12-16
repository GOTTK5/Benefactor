const entryId = location.pathname.split('/').pop();
const api = `/api/coach/entries/${entryId}/question`;
let data = null;

async function call(method, url, body) {
  const res = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(out.error || 'Something went wrong');
  return out;
}

function render() {
  const q = data.question;
  document.getElementById('alias').textContent = data.learnerAlias;
  document.getElementById('thought').textContent = data.thoughtText;

  const box = document.getElementById('question');
  box.replaceChildren(...q.text.split('\n').map((line) => el('p', line)));
  document.getElementById('question-meta').textContent =
    `Attempt ${q.attempts}${q.editedByCoach ? ' · edited by you' : ''}`;

  const badge = document.getElementById('badge');
  const warn = data.warnings.length > 0 || q.stale;
  badge.textContent = warn ? '⚠ Check this question' : '✓ Intent check passed';
  badge.className = `badge ${warn ? 'badge-warn' : 'badge-ok'}`;
  document.getElementById('warnings').replaceChildren(...data.warnings.map((w) => el('li', w)));
  document.getElementById('stale').hidden = !q.stale;

  document.getElementById('intended').textContent = data.review.intendedNotice;
  document.getElementById('coach-trap').textContent = `Your trap: ${data.review.trapLabel}`;
  document.getElementById('ai-notice').textContent = q.aiNoticeGuess;
  document.getElementById('ai-trap').textContent =
    q.trapMatched === null ? `AI's trap guess: ${q.guessedTrapLabel} (not compared: you chose "Other")`
      : `AI's trap guess: ${q.guessedTrapLabel} ${q.trapMatched ? '✓ matches' : '✗ different'}`;

  for (const b of document.querySelectorAll('.choice')) {
    b.setAttribute('aria-pressed', String(String(q.coachSaysNoticeMatches) === b.dataset.match));
  }

  const sent = Boolean(q.sentAt);
  document.getElementById('actions').hidden = sent;
  document.querySelectorAll('.choice').forEach((b) => { b.disabled = sent; });
  const sentP = document.getElementById('sent');
  sentP.hidden = !sent;
  if (sent) sentP.textContent = `Sent to the learner on ${new Date(q.sentAt).toLocaleString()}.`;
  document.getElementById('approve-btn').disabled = q.stale;
  document.getElementById('approve').hidden = false;
}

async function load() {
  data = await call('GET', api);
  render();
}

// Runs an action with the buttons disabled and a "working" note; reloads the data after.
async function run(fn) {
  const err = document.getElementById('action-error');
  const buttons = document.querySelectorAll('#approve button');
  err.textContent = '';
  buttons.forEach((b) => { b.disabled = true; });
  document.getElementById('busy').hidden = false;
  try {
    await fn();
  } catch (ex) {
    err.textContent = ex.message;
  }
  document.getElementById('busy').hidden = true;
  buttons.forEach((b) => { b.disabled = false; });
  try { await load(); } catch (ex) { err.textContent = ex.message; }
}

document.getElementById('back-review').href = `/coach/review/${entryId}`;

for (const b of document.querySelectorAll('.choice')) {
  b.onclick = () => run(() => call('PUT', `${api}/notice-match`, { matches: b.dataset.match === 'true' }));
}

document.getElementById('regen-btn').onclick = () => run(() => call('POST', api));

document.getElementById('edit-btn').onclick = () => {
  document.getElementById('edit-text').value = data.question.text;
  document.getElementById('edit-box').hidden = false;
};
document.getElementById('cancel-edit').onclick = () => { document.getElementById('edit-box').hidden = true; };
document.getElementById('save-edit').onclick = () =>
  run(async () => {
    await call('PUT', api, { text: document.getElementById('edit-text').value });
    document.getElementById('edit-box').hidden = true;
  });

document.getElementById('approve-btn').onclick = () => {
  if (data.question.coachSaysNoticeMatches == null) {
    document.getElementById('action-error').textContent = 'Answer "Same meaning?" first.';
    return;
  }
  if ((data.warnings.length || data.question.coachSaysNoticeMatches === false) &&
      !confirm('This question has warnings or a different meaning. Send it anyway?')) return;
  run(async () => {
    const out = await call('POST', `${api}/approve`);
    location.href = out.redirect;
  });
};

load().catch((ex) => { document.getElementById('load-error').textContent = ex.message; });
