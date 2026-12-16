// Lists B's own entries with their status. Built with textContent so entry text is never treated as HTML.
const SCENARIO_LABELS = { study: 'Study', work: 'Work', relationship: 'Relationship', money: 'Money', other: 'Other' };

function entryItem(e) {
  const li = document.createElement('li');
  const meta = document.createElement('div');
  meta.className = 'muted';
  meta.textContent = `${SCENARIO_LABELS[e.scenarioType] || e.scenarioType} · ${new Date(e.createdAt).toLocaleString()} · ${e.statusLabel}`;
  const text = document.createElement(e.status === 'safety_stop' ? 'div' : 'a');
  text.textContent = e.thoughtText.length > 140 ? e.thoughtText.slice(0, 140) + '…' : e.thoughtText;
  if (e.status !== 'safety_stop') {
    text.href = `/learner/entry/${e.id}`;
    text.className = 'entry-link';
  }
  if (e.status === 'question_sent') li.classList.add('needs-action');
  li.append(text, meta);
  if (e.status === 'safety_stop') {
    const a = document.createElement('a');
    a.href = '/learner/safety';
    a.textContent = 'Why is this paused?';
    li.append(a);
  }
  return li;
}

fetch('/api/entries/mine')
  .then((r) => (r.ok ? r.json() : Promise.reject(new Error('Could not load your entries'))))
  .then(({ entries }) => {
    document.getElementById('entries-empty').hidden = entries.length > 0;
    document.getElementById('entries').append(...entries.map(entryItem));
  })
  .catch((err) => { document.getElementById('entries-error').textContent = err.message; });
