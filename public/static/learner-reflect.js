// The learner's view of one thought: waiting → answer the question → before/after.
const entryId = location.pathname.split('/').pop();
const $ = (id) => document.getElementById(id);

function paragraphs(lines) {
  return lines.map((q) => el('p', q));
}

async function load() {
  const e = await api('GET', `/api/entries/${entryId}`);
  if (e.paused) { location.href = '/learner/safety'; return; }
  $('loading').hidden = true;
  $('meta').textContent = `${SCENARIO_LABELS[e.scenarioType] || e.scenarioType} · written ${niceDate(e.createdAt)}`;

  const state = e.rewrite ? 'done' : e.question ? 'answer' : 'waiting';
  $('waiting').hidden = state !== 'waiting';
  $('answer').hidden = state !== 'answer';
  $('done').hidden = state !== 'done';

  if (state === 'waiting') {
    // Show what they wrote under the waiting banner.
    const card = el('section', null, 'card flat');
    card.append(el('h3', 'What you wrote', 'muted'));
    const t = el('p', e.thoughtText, 'quote label-thought');
    const r = el('p', e.reasonsText, 'quote label-reasons');
    card.append(t, r);
    $('waiting').after(card);
  }
  if (state === 'answer') {
    $('thought').textContent = e.thoughtText;
    $('reasons').textContent = e.reasonsText;
    $('questions').replaceChildren(...paragraphs(e.question.questions));
  }
  if (state === 'done') {
    $('before-thought').textContent = e.thoughtText;
    $('before-reasons').textContent = e.reasonsText;
    $('done-question').replaceChildren(...paragraphs(e.question ? e.question.questions : []));
    $('rewrite-text').textContent = e.rewrite.text;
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
