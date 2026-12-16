function waitingItem(e) {
  const li = el('li');
  const link = el('a', `${e.learnerAlias} · ${SCENARIO_LABELS[e.scenarioType] || e.scenarioType}`);
  link.href = `/coach/review/${e.id}`;
  const state = e.questionDrafted ? ' · question drafted' : e.reviewed ? ' · review saved' : '';
  const meta = el('div', `Waiting ${waitingTime(e.createdAt)}${state}`, 'muted');
  li.append(link, meta);
  return li;
}

function scoreItem(e) {
  const li = el('li');
  const link = el('a', `${e.learnerAlias} · ${SCENARIO_LABELS[e.scenarioType] || e.scenarioType}`);
  link.href = `/coach/score/${e.id}`;
  li.append(link, el('div', 'Rewritten · scores to check', 'muted'));
  return li;
}

function pausedItem(e) {
  return el('li', `${e.learnerAlias} · Paused for safety · ${waitingTime(e.createdAt)} ago`);
}

fetch('/api/coach/learners').then((r) => r.json()).then((ls) => {
  const p = document.getElementById('learners');
  if (!ls.length) return;
  p.append(document.createTextNode('Learner dashboard: '));
  ls.forEach((l, i) => {
    if (i) p.append(document.createTextNode(', '));
    const a = el('a', l.alias);
    a.href = `/coach/learner/${l.id}`;
    p.append(a);
  });
});

fetch('/api/coach/queue')
  .then((r) => (r.ok ? r.json() : Promise.reject(new Error('Could not load the queue'))))
  .then(({ toScore, waiting, paused }) => {
    document.getElementById('score-section').hidden = toScore.length === 0;
    document.getElementById('to-score').append(...toScore.map(scoreItem));
    document.getElementById('waiting-empty').hidden = waiting.length > 0;
    document.getElementById('waiting').append(...waiting.map(waitingItem));
    document.getElementById('paused-section').hidden = paused.length === 0;
    document.getElementById('paused').append(...paused.map(pausedItem));
  })
  .catch((err) => { document.getElementById('queue-error').textContent = err.message; });
