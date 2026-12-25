const entryId = location.pathname.split('/').pop();
const base = `/api/coach/entries/${entryId}/question`;
const viewRound = new URLSearchParams(location.search).get('round'); // looking at an already-sent round
const $ = (id) => document.getElementById(id);
let data = null;

function render() {
  const q = data.question;
  $('alias').textContent = data.learnerAlias;
  $('approve-btn').textContent = `Send to ${data.learnerAlias}`;
  $('thought').textContent = data.thoughtText;
  $('thought-label').textContent = data.isLatestVersion ? 'Their latest version' : 'Their thought';
  $('focus-line').textContent = `“${data.review.highlightedText}”`;
  if (data.round > 1) {
    $('round-badge').hidden = false;
    $('round-badge').textContent = `Round ${data.round} of up to ${data.maxRounds}`;
  }
  $('question').replaceChildren(...q.text.split('\n').map((line) => el('p', line)));
  $('question-meta').textContent = `Version ${q.attempts}, written by the AI`;
  $('tool-preview').hidden = !data.tool;
  if (data.tool) { $('tool-title').textContent = data.tool.title; $('tool-text').textContent = data.tool.text; }

  const warn = data.warnings.length > 0 || q.stale;
  $('badge').textContent = q.pending ? 'Checking…' : warn ? '⚠ Take a look' : '✓ Looks good';
  $('badge').className = `pill ${q.pending ? 'pill-wait' : warn ? 'pill-warn' : 'pill-ok'}`;
  $('checking').hidden = !q.pending;
  $('compare').hidden = q.pending;
  document.querySelector('.verdict').hidden = q.pending;
  $('warnings').replaceChildren(...data.warnings.map((w) => el('li', w)));
  $('stale').hidden = !q.stale;

  $('intended').textContent = data.review.intendedNotice;
  $('coach-trap').textContent = `Your trap: ${data.review.trapLabel}`;
  $('ai-notice').textContent = (q.aiNoticeGuess || '').replace(/^This question wants the learner to notice\s*/i, '…');
  $('ai-trap').textContent = q.trapMatched === null
    ? `Its trap guess: ${q.guessedTrapLabel} (not compared, because you chose "Other")`
    : `Its trap guess: ${q.guessedTrapLabel} ${q.trapMatched ? '✓ same as yours' : '✗ different from yours'}`;

  for (const b of document.querySelectorAll('.choice')) {
    b.setAttribute('aria-pressed', String(String(q.coachSaysNoticeMatches) === b.dataset.match));
  }

  const sent = Boolean(q.sentAt);
  $('actions').hidden = sent;
  $('reword-box').hidden = sent;
  document.querySelectorAll('.choice').forEach((b) => { b.disabled = sent; });
  $('sent').hidden = !sent;
  if (sent) $('sent').textContent = `✓ Sent to ${data.learnerAlias} on ${new Date(q.sentAt).toLocaleString()}. They'll see it on their home page.`;
  const saidNo = q.coachSaysNoticeMatches === false;
  $('no-hint').hidden = sent || !saidNo;
  $('approve-btn').disabled = q.stale || q.pending || saidNo;
  $('approve').hidden = false;
}

// Step 2: the meaning check runs after the question is shown, so the coach doesn't wait for both.
let checking = false;
async function runCheck() {
  if (checking) return;
  checking = true;
  $('action-error').textContent = '';
  try {
    await api('POST', `${base}/check`);
  } catch (ex) {
    // Usually Google's AI was busy for a moment. Retrying the check keeps this question;
    // "Write a new one" would throw it away.
    const again = el('button', 'Check again');
    again.type = 'button';
    again.className = 'btn btn-secondary btn-sm';
    again.style.marginLeft = '8px';
    again.onclick = () => runCheck();
    $('action-error').replaceChildren(`${ex.message} `, again);
  }
  checking = false;
  data = await api('GET', base);
  render();
}

async function load() {
  data = await api('GET', viewRound ? `${base}?round=${encodeURIComponent(viewRound)}` : base);
  render();
  if (data.question.pending && !data.question.sentAt) runCheck();
}

// Runs an action with the buttons disabled and a "working" note, then reloads.
async function run(fn) {
  const buttons = document.querySelectorAll('#approve button');
  $('action-error').textContent = '';
  buttons.forEach((b) => { b.disabled = true; });
  $('busy').hidden = false;
  try { await fn(); } catch (ex) { $('action-error').textContent = ex.message; }
  $('busy').hidden = true;
  buttons.forEach((b) => { b.disabled = false; });
  try { await load(); } catch (ex) { $('action-error').textContent = ex.message; }
}

$('back-review').href = `/coach/review/${entryId}`;

for (const b of document.querySelectorAll('.choice')) {
  b.onclick = () => run(() => api('PUT', `${base}/notice-match`, { matches: b.dataset.match === 'true' }));
}
$('regen-btn').onclick = () => run(() => api('POST', base));
for (const b of document.querySelectorAll('.reword-btn')) {
  b.onclick = () => run(() => api('POST', base, { request: b.dataset.request }));
}

$('approve-btn').onclick = () => {
  if (data.question.coachSaysNoticeMatches == null) {
    $('action-error').textContent = 'First answer "Do the two boxes say the same thing?" above.';
    return;
  }
  if (data.question.coachSaysNoticeMatches === false) {
    $('action-error').textContent = "You said the meaning didn't come through. Ask the AI to change it or write a new one first.";
    return;
  }
  if (data.warnings.length && !confirm('The check raised a warning, but you said your meaning came through. Send it anyway?')) return;
  run(async () => {
    const out = await api('POST', `${base}/approve`);
    location.href = out.redirect;
  });
};

load().catch((ex) => { $('load-error').textContent = ex.message; });
