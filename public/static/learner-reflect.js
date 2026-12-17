// The learner's view of one thought, through up to 3 rounds:
// waiting → answer round N → coach is reading → (maybe another round) → done.
const entryId = location.pathname.split('/').pop();
const $ = (id) => document.getElementById(id);

async function load() {
  const e = await api('GET', `/api/entries/${entryId}`);
  if (e.paused) { location.href = '/learner/safety'; return; }
  $('loading').hidden = true;
  $('meta').textContent = `${SCENARIO_LABELS[e.scenarioType] || e.scenarioType} · written ${niceDate(e.createdAt)}`;

  const rounds = e.rounds || [];
  const answered = rounds.filter((r) => r.rewrite);
  const state = e.status === 'scored' ? 'done' : e.canRewrite ? 'answer' : 'waiting';
  $('waiting').hidden = state !== 'waiting';
  $('answer').hidden = state !== 'answer';
  $('done').hidden = state !== 'done';

  if (state === 'waiting') {
    if (answered.length) {
      $('waiting-title').textContent = 'Thanks. Your coach will read your new version';
      $('waiting-text').textContent = answered.length < e.maxRounds
        ? "Sometimes they send another question to help you look a little deeper. If they do, you'll see it here and on your home page."
        : "You've thought this one through. Your coach will finish it from here.";
    }
  }
  if (state === 'answer') {
    const current = rounds.find((r) => r.round === e.round);
    $('round-badge').textContent = 'Follow-up question';
    $('round-badge').hidden = e.round <= 1;
    $('questions').replaceChildren(...current.questions.map((q) => el('p', q)));
    $('tool').hidden = !current.tool;
    if (current.tool) { $('tool-title').textContent = current.tool.title; $('tool-text').textContent = current.tool.text; }
    const box = $('current-text');
    if (e.round > 1) {
      const prev = rounds.find((r) => r.round === e.round - 1);
      $('current-label').textContent = 'Your latest version';
      box.replaceChildren(el('p', prev.rewrite.text, 'quote tl-rewrite'));
    } else {
      box.replaceChildren(el('p', e.thoughtText, 'quote label-thought'), el('p', e.reasonsText, 'quote label-reasons'));
    }
  }
  if (state === 'done') {
    $('before-thought').textContent = e.thoughtText;
    $('before-reasons').textContent = e.reasonsText;
    const last = answered[answered.length - 1];
    $('final-text').textContent = last ? last.rewrite.text : '';
    $('after-label').textContent = `After ${answered.length} question${answered.length === 1 ? '' : 's'}`;
  }
  // Show the journey once there's more than the first version to show.
  if (state !== 'waiting' || answered.length || rounds.length) {
    const showJourney = (state === 'answer' && e.round > 1) || state === 'done' || (state === 'waiting' && answered.length);
    $('journey').hidden = !showJourney;
    if (showJourney) roundsTimeline($('timeline'), { thoughtText: e.thoughtText, reasonsText: e.reasonsText, history: rounds, forLearner: true });
  }
  if (state === 'waiting' && !answered.length) {
    const card = el('section', null, 'card flat');
    card.append(el('h3', 'What you wrote', 'muted'), el('p', e.thoughtText, 'quote label-thought'), el('p', e.reasonsText, 'quote label-reasons'));
    $('waiting').after(card);
  }
  $('reflect').hidden = false;
}

$('rewrite-form').onsubmit = async (ev) => {
  ev.preventDefault();
  const btn = ev.target.querySelector('button');
  $('rewrite-error').textContent = '';
  btn.disabled = true;
  btn.textContent = 'Sending…';
  try {
    const data = await api('POST', `/api/entries/${entryId}/rewrite`, { text: $('rewrite').value });
    if (data.redirect === location.pathname) { location.reload(); return; }
    location.href = data.redirect;
  } catch (ex) {
    $('rewrite-error').textContent = ex.message;
    btn.disabled = false;
    btn.textContent = 'Send my new version';
  }
};

load().catch((ex) => { $('loading').hidden = true; $('load-error').textContent = ex.message; });
