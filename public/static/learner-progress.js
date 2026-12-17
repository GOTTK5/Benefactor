// Friendly progress only: the learner never sees a score (SPEC section 13).
Promise.all([api('GET', '/api/progress'), api('GET', '/api/entries/mine')]).then(([d, mine]) => {
  const n = d.caughtThisWeek;
  document.getElementById('caught-headline').textContent = n
    ? `This week you spotted the trap yourself in ${n} of your ${d.scoredThisWeek} thought${d.scoredThisWeek === 1 ? '' : 's'}`
    : d.caughtTotal ? `You've spotted the trap yourself in ${d.caughtTotal} of ${d.scoredTotal} thoughts so far` : 'Your progress';
  document.getElementById('stat-week').textContent = d.scoredThisWeek ? `${n} of ${d.scoredThisWeek}` : '0';
  document.getElementById('stat-total').textContent = `${d.caughtTotal} of ${d.scoredTotal}`;
  const visible = mine.entries.filter((e) => e.status !== 'safety_stop');
  document.getElementById('stat-thoughts').textContent = `${visible.filter((e) => e.status === 'scored').length} of ${visible.length}`;
  document.getElementById('stat-checkins').textContent = `${d.checkInDays} of ${d.totalDays}`;

  document.getElementById('caught-empty').hidden = d.caught.length > 0;
  document.getElementById('caught-list').replaceChildren(...d.caught.map((c) => {
    const li = el('li');
    const item = el('div', null, 'entry-item');
    const main = el('div', null, 'main');
    main.append(el('div', c.trapLabel, 'title'), el('div', c.dateLabel, 'meta'));
    item.append(el('span', '✓', 'avatar'), main);
    li.append(item);
    return li;
  }));
  document.getElementById('insight').textContent = d.insight;

  const labels = d.days.map((x) => x.label);
  lineChart(document.getElementById('mood-chart'), {
    labels, series: [{ name: 'Mood', color: CHART_COLORS.blue, values: d.days.map((x) => x.mood) }],
    yMin: 1, yMax: 5, yTicks: [1, 2, 3, 4, 5], height: 220, ariaLabel: 'Mood over the last 3 weeks',
  });
  lineChart(document.getElementById('sleep-chart'), {
    labels, series: [{ name: 'Sleep', color: CHART_COLORS.blue, values: d.days.map((x) => x.sleepHours) }],
    yMin: 0, yMax: 10, yTicks: [0, 2, 4, 6, 8, 10], yFormat: (v) => `${v} h`, height: 220, ariaLabel: 'Hours of sleep over the last 3 weeks',
  });
}).catch((e) => { document.getElementById('load-error').textContent = e.message; });
