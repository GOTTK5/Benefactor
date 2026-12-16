// Reflect screen. Everything is set with textContent, never as HTML.
const SCENARIO_LABELS = { study: 'Study', work: 'Work', relationship: 'Relationship', money: 'Money', other: 'Other' };
const entryId = location.pathname.split('/').pop();
const $ = (id) => document.getElementById(id);

async function load() {
  const res = await fetch(`/api/entries/${entryId}`);
  if (!res.ok) throw new Error(res.status === 404 ? 'Entry not found.' : 'Could not load this entry.');
  const e = await res.json();
  if (e.paused) { location.href = '/learner/safety'; return; }

  $('meta').textContent = `${SCENARIO_LABELS[e.scenarioType] || e.scenarioType} · ${new Date(e.createdAt).toLocaleString()} · ${e.statusLabel}`;
  $('thought').textContent = e.thoughtText;
  $('reasons').textContent = e.reasonsText;

  $('waiting').hidden = Boolean(e.question);
  $('question-section').hidden = !e.question;
  if (e.question) {
    $('questions').replaceChildren(...e.question.questions.map((q) => {
      const p = document.createElement('p');
      p.textContent = q;
      return p;
    }));
  }
  $('rewrite-form').hidden = !e.canRewrite;
  $('rewrite-section').hidden = !e.rewrite;
  if (e.rewrite) $('rewrite-text').textContent = e.rewrite.text;
  $('reflect').hidden = false;
}

$('rewrite-form').onsubmit = async (ev) => {
  ev.preventDefault();
  const btn = ev.target.querySelector('button');
  $('rewrite-error').textContent = '';
  btn.disabled = true;
  try {
    const res = await fetch(`/api/entries/${entryId}/rewrite`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: $('rewrite').value }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Could not send your rewrite');
    if (data.redirect === location.pathname) await load();
    else location.href = data.redirect;
  } catch (ex) {
    $('rewrite-error').textContent = ex.message;
  }
  btn.disabled = false;
};

load().catch((ex) => { $('load-error').textContent = ex.message; });
