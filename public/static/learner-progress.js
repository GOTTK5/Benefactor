// Friendly progress only: no scores are ever shown to the learner (SPEC section 13).
fetch('/api/progress').then((r) => (r.ok ? r.json() : Promise.reject(new Error('Could not load your progress')))).then((d) => {
  const n = d.caughtThisWeek;
  document.getElementById('caught-headline').textContent = n
    ? `You caught ${n} thinking trap${n === 1 ? '' : 's'} on your own this week`
    : d.caught.length ? 'No traps caught on your own this week yet' : 'Catching traps on your own';
  document.getElementById('caught-sub').textContent = d.caught.length
    ? 'Times you noticed a thinking trap in your first draft, before any question from your coach:'
    : 'When you notice a thinking trap in your first draft, before your coach asks anything, it will show up here.';
  document.getElementById('caught-list').replaceChildren(...d.caught.map((c) => {
    const li = document.createElement('li');
    li.textContent = `${c.trapLabel} · ${c.dateLabel}`;
    return li;
  }));
  document.getElementById('insight').textContent = d.insight;

  const labels = d.days.map((x) => x.label);
  lineChart(document.getElementById('mood-chart'), {
    labels, series: [{ name: 'Mood', color: CHART_COLORS.blue, values: d.days.map((x) => x.mood) }],
    yMin: 1, yMax: 5, yTicks: [1, 2, 3, 4, 5], height: 190, ariaLabel: 'Mood over the last 3 weeks',
  });
  lineChart(document.getElementById('sleep-chart'), {
    labels, series: [{ name: 'Sleep', color: CHART_COLORS.blue, values: d.days.map((x) => x.sleepHours) }],
    yMin: 0, yMax: 10, yTicks: [0, 2, 4, 6, 8, 10], yFormat: (v) => `${v} h`, height: 190, ariaLabel: 'Hours of sleep over the last 3 weeks',
  });
}).catch((e) => { document.getElementById('load-error').textContent = e.message; });
