function waitingItem(e) {
  const li = el('li');
  const link = el('a', `${e.learnerAlias} · ${SCENARIO_LABELS[e.scenarioType] || e.scenarioType}`);
  link.href = `/coach/review/${e.id}`;
  const state = e.questionDrafted ? ' · question drafted' : e.reviewed ? ' · review saved' : '';
  const meta = el('div', `Waiting ${waitingTime(e.createdAt)}${state}`, 'muted');
  li.append(link, meta);
  return li;
}

function pausedItem(e) {
  return el('li', `${e.learnerAlias} · Paused for safety · ${waitingTime(e.createdAt)} ago`);
}

fetch('/api/coach/queue')
  .then((r) => (r.ok ? r.json() : Promise.reject(new Error('Could not load the queue'))))
  .then(({ waiting, paused }) => {
    document.getElementById('waiting-empty').hidden = waiting.length > 0;
    document.getElementById('waiting').append(...waiting.map(waitingItem));
    document.getElementById('paused-section').hidden = paused.length === 0;
    document.getElementById('paused').append(...paused.map(pausedItem));
  })
  .catch((err) => { document.getElementById('queue-error').textContent = err.message; });
