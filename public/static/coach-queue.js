function greet() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}
document.addEventListener('user-ready', (e) => {
  document.getElementById('greeting').textContent = `${greet()}, ${e.detail.alias}`;
});

function item({ href, title, meta, pill, pillClass, cta }) {
  const li = el('li');
  const a = el(href ? 'a' : 'div', null, 'entry-item');
  if (href) a.href = href;
  const main = el('div', null, 'main');
  main.append(el('div', title, 'title'));
  main.append(meta);
  a.append(el('span', avatarText(title), 'avatar'), main);
  if (pill) a.append(el('span', pill, `pill ${pillClass}`));
  if (cta) a.append(el('span', cta, 'btn btn-secondary btn-sm'));
  li.append(a);
  return li;
}

function metaLine(e, extra) {
  const m = el('div', null, 'meta');
  m.append(scenarioTag(e.scenarioType), document.createTextNode(` · ${extra}`));
  return m;
}

api('GET', '/api/coach/queue').then(({ rewritten: toScore, waiting, paused }) => {
  document.getElementById('n-waiting').textContent = waiting.length;
  document.getElementById('n-score').textContent = toScore.length;
  document.getElementById('n-paused').textContent = paused.length;
  document.getElementById('n-oldest').textContent = waiting.length ? waitingTime(waiting[0].createdAt) : 'none';
  const parts = [];
  if (waiting.length) parts.push(`${waiting.length} new thought${waiting.length === 1 ? '' : 's'} to write a question for`);
  if (toScore.length) parts.push(`${toScore.length} answer${toScore.length === 1 ? '' : 's'} to read`);
  document.getElementById('lead').textContent = parts.length
    ? `You have ${parts.join(' and ')}. Start with the one that has waited longest.`
    : "You're all caught up. Nothing is waiting for you right now.";

  document.getElementById('waiting-empty').hidden = waiting.length > 0;
  document.getElementById('waiting').replaceChildren(...waiting.map((e) => item({
    href: e.questionDrafted ? `/coach/approve/${e.id}` : `/coach/review/${e.id}`,
    title: e.learnerAlias,
    meta: metaLine(e, `waiting ${waitingTime(e.createdAt)}`),
    pill: e.questionDrafted ? 'Question drafted' : e.reviewed ? 'Review saved' : 'New',
    pillClass: e.questionDrafted ? 'pill-info' : e.reviewed ? 'pill-wait' : 'pill-turn',
    cta: e.questionDrafted ? 'Check question' : 'Review',
  })));

  document.getElementById('score-empty').hidden = toScore.length > 0;
  document.getElementById('to-score').replaceChildren(...toScore.map((e) => item({
    href: e.followUpDrafted ? `/coach/approve/${e.id}` : e.followUpReviewed ? `/coach/review/${e.id}` : `/coach/next/${e.id}`,
    title: e.learnerAlias,
    meta: metaLine(e, `round ${e.round} of up to ${e.maxRounds} answered`),
    pill: e.followUpDrafted ? `Round ${e.round + 1} question drafted` : e.canAskMore ? `Round ${e.round} of ${e.maxRounds} done` : `All ${e.maxRounds} rounds done`,
    pillClass: e.canAskMore ? 'pill-info' : 'pill-turn',
    cta: e.followUpDrafted ? 'Check question' : e.followUpReviewed ? 'Continue' : 'Read it',
  })));

  document.getElementById('paused-section').hidden = paused.length === 0;
  document.getElementById('paused').replaceChildren(...paused.map((e) => {
    const m = el('div', `Paused ${waitingTime(e.createdAt)} ago`, 'meta');
    return item({ title: e.learnerAlias, meta: m, pill: 'Paused for safety', pillClass: 'pill-paused' });
  }));
}).catch((err) => { document.getElementById('queue-error').textContent = err.message; });

api('GET', '/api/coach/learners').then((ls) => {
  const list = document.getElementById('learner-list');
  if (!ls.length) { list.replaceWith(el('p', 'No learners yet.', 'muted small')); return; }
  const SHOW = 5;
  const render = (all) => list.replaceChildren(...(all ? ls : ls.slice(0, SHOW)).map((l) => {
    const li = el('li');
    const a = el('a', null, 'entry-item');
    a.style.padding = '9px 12px';
    a.href = `/coach/learner/${l.id}`;
    a.append(el('span', avatarText(l.alias), 'avatar'), el('span', l.alias, 'main title'), el('span', 'Progress ›', 'small muted'));
    li.append(a);
    return li;
  }));
  render(false);
  if (ls.length > SHOW) {
    const more = el('button', `Show all ${ls.length} learners`, 'link-button');
    more.type = 'button';
    more.style.marginTop = '10px';
    more.onclick = () => { render(true); more.remove(); };
    list.after(more);
  }
}).catch(() => {});
