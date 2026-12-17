// Learner home: greeting, "your turn" banner, and the list of the learner's thoughts.
if (new URLSearchParams(location.search).get('sent')) {
  document.getElementById('sent-banner').hidden = false;
  history.replaceState(null, '', '/learner');
}

function greet() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}
document.addEventListener('user-ready', (e) => {
  document.getElementById('greeting').textContent = `${greet()}, ${e.detail.alias}`;
});

function entryItem(e) {
  const li = el('li');
  const paused = e.status === 'safety_stop';
  const item = el(paused ? 'div' : 'a', null, `entry-item${e.status === 'question_sent' ? ' turn' : ''}`);
  if (!paused) item.href = `/learner/entry/${e.id}`;
  const main = el('div', null, 'main');
  main.append(el('div', e.thoughtText, 'title'));
  const meta = el('div', null, 'meta');
  meta.append(scenarioTag(e.scenarioType), document.createTextNode(` · ${niceDate(e.createdAt)}`));
  main.append(meta);
  if (paused) {
    const help = el('a', 'Paused for your safety. See where to get help', 'small');
    help.href = '/learner/safety';
    main.append(help);
  }
  item.append(main, learnerPill(e.status, e.round));
  if (!paused) item.append(el('span', '›', 'go'));
  li.append(item);
  return li;
}

api('GET', '/api/entries/mine')
  .then(({ entries }) => {
    document.getElementById('entries-empty').hidden = entries.length > 0;
    document.getElementById('entries').replaceChildren(...entries.map(entryItem));
    const turn = entries.filter((e) => e.status === 'question_sent');
    if (turn.length) {
      document.getElementById('turn-banner').hidden = false;
      document.getElementById('turn-title').textContent =
        turn.length === 1 ? 'Your coach sent you a question' : `Your coach sent you ${turn.length} questions`;
      document.getElementById('turn-link').href = `/learner/entry/${turn[0].id}`;
      document.getElementById('greeting-lead').textContent = 'A question from your coach is waiting for you.';
    }
  })
  .catch((err) => { document.getElementById('entries-error').textContent = err.message; });
