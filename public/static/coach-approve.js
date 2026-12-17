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
  $('question-meta').textContent = `Version ${q.attempts}${q.editedByCoach ? ', edited by you' : ', written by the AI'}`;

  const warn = data.warnings.length > 0 || q.stale;
  $('badge').textContent = warn ? '⚠ Take a look' : '✓ Looks good';
  $('badge').className = `pill ${warn ? 'pill-warn' : 'pill-ok'}`;
  $('warnings').replaceChildren(...data.warnings.map((w) => el('li', w)));
  $('stale').hidden = !q.stale;

  $('intended').textContent = data.review.intendedNotice;
  $('coach-trap').textContent = `Your trap: ${data.review.trapLabel}`;
  $('ai-notice').textContent = q.aiNoticeGuess.replace(/^This question wants the learner to notice\s*/i, '…');
  $('ai-trap').textContent = q.trapMatched === null
    ? `Its trap guess: ${q.guessedTrapLabel} (not compared, because you chose "Other")`
    : `Its trap guess: ${q.guessedTrapLabel} ${q.trapMatched ? '✓ same as yours' : '✗ different from yours'}`;

  for (const b of document.querySelectorAll('.choice')) {
    b.setAttribute('aria-pressed', String(String(q.coachSaysNoticeMatches) === b.dataset.match));
  }

  const sent = Boolean(q.sentAt);
  $('actions').hidden = sent;
  document.querySelectorAll('.choice').forEach((b) => { b.disabled = sent; });
  $('sent').hidden = !sent;
  if (sent) $('sent').textContent = `✓ Sent to ${data.learnerAlias} on ${new Date(q.sentAt).toLocaleString()}. They'll see it on their home page.`;
  $('approve-btn').disabled = q.stale;
  $('approve').hidden = false;
}

async function load() {
  data = await api('GET', viewRound ? `${base}?round=${encodeURIComponent(viewRound)}` : base);
  render();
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
$('edit-btn').onclick = () => { $('edit-text').value = data.question.text; $('edit-box').hidden = false; $('edit-text').focus(); };
$('cancel-edit').onclick = () => { $('edit-box').hidden = true; };
$('save-edit').onclick = () => run(async () => { await api('PUT', base, { text: $('edit-text').value }); $('edit-box').hidden = true; });

$('approve-btn').onclick = () => {
  if (data.question.coachSaysNoticeMatches == null) {
    $('action-error').textContent = 'First answer "Do these mean the same thing?" above.';
    return;
  }
  if ((data.warnings.length || data.question.coachSaysNoticeMatches === false) &&
      !confirm('This question has a warning, or you said the meaning drifted. Send it anyway?')) return;
  run(async () => {
    const out = await api('POST', `${base}/approve`);
    location.href = out.redirect;
  });
};

load().catch((ex) => { $('load-error').textContent = ex.message; });
