const learnerId = location.pathname.split('/').pop();
const show = (v) => (v == null ? '—' : String(v));

function fillTable(table, headers, rows) {
  table.replaceChildren();
  const hr = table.insertRow();
  for (const h of headers) { const th = document.createElement('th'); th.textContent = h; hr.append(th); }
  for (const r of rows) { const tr = table.insertRow(); for (const c of r) tr.insertCell().textContent = c; }
  if (!rows.length) { const td = table.insertRow().insertCell(); td.colSpan = headers.length; td.textContent = 'Nothing yet.'; td.className = 'muted'; }
}

api('GET', `/api/coach/learners/${learnerId}`).then((d) => {
  const a = d.learner.alias;
  document.getElementById('alias').textContent = a;
  document.title = `${a} · progress · Benefactor`;

  const scored = d.weeks.filter((w) => w.firstAvg != null);
  const first = scored[0];
  const last = scored[scored.length - 1];
  const caught = d.recurringTraps.reduce((n, t) => n + t.caughtAlone, 0);
  document.getElementById('st-latest').textContent = last ? last.firstAvg : '—';
  document.getElementById('st-change').textContent = first && last && scored.length > 1
    ? `${last.firstAvg - first.firstAvg >= 0 ? '+' : ''}${Math.round((last.firstAvg - first.firstAvg) * 10) / 10}` : '—';
  document.getElementById('st-caught').textContent = caught;
  document.getElementById('st-coached').textContent = d.entries.filter((e) => e.first != null).length;

  // One plain-language answer to "is it working?"
  let headline = 'Not enough scored thoughts yet. Confirm a few scores and the trend will show here.';
  if (scored.length >= 2) {
    const diff = last.firstAvg - first.firstAvg;
    headline = diff > 0.4
      ? `Yes, so far. Their first versions went from ${first.firstAvg} to ${last.firstAvg} out of 3 over ${scored.length} weeks: they're doing more of the thinking on their own.`
      : diff < -0.4
        ? `Not lately. Their first versions dropped from ${first.firstAvg} to ${last.firstAvg} out of 3. Check whether the topics got harder (see "By topic").`
        : `Holding steady at about ${last.firstAvg} out of 3 for their first versions. Look at which traps keep coming up.`;
  }
  document.getElementById('headline').textContent = headline;

  document.getElementById('dash').hidden = false; // charts measure their width, so show first
  const labels = d.weeks.map((w) => w.label.replace('Week of ', ''));
  lineChart(document.getElementById('score-chart'), {
    labels,
    series: [
      { name: 'First version', color: CHART_COLORS.blue, values: d.weeks.map((w) => w.firstAvg) },
      { name: 'Rewrite', color: CHART_COLORS.orange, values: d.weeks.map((w) => w.rewriteAvg) },
    ],
    yMin: 0, yMax: 3, yTicks: [0, 1, 2, 3], height: 230, ariaLabel: 'Average first-version and rewrite score by week',
  });
  lineChart(document.getElementById('mood-chart'), {
    labels, series: [{ name: 'Average mood', color: CHART_COLORS.gray, values: d.weeks.map((w) => w.avgMood) }],
    yMin: 1, yMax: 5, yTicks: [1, 2, 3, 4, 5], height: 170, ariaLabel: 'Average mood by week',
  });

  fillTable(document.getElementById('trap-table'), ['Trap', 'Tagged', 'Caught alone'],
    d.recurringTraps.map((t) => [t.formalName ? `${t.plainLabel} (${t.formalName})` : t.plainLabel, t.count, t.caughtAlone]));
  fillTable(document.getElementById('scenario-table'), ['Topic', 'Thoughts', 'First version', 'Rewrite'],
    d.byScenario.map((s) => [SCENARIO_LABELS[s.scenarioType] || s.scenarioType, s.entries, show(s.firstAvg), show(s.rewriteAvg)]));
  const notes = ['Newest first. Scores are out of 3.'];
  if (d.unconfirmed) notes.push(`${d.unconfirmed} rewrite${d.unconfirmed === 1 ? '' : 's'} still need${d.unconfirmed === 1 ? 's' : ''} your score check.`);
  if (d.pausedCount) notes.push(`${d.pausedCount} paused for safety, not counted.`);
  document.getElementById('entries-note').textContent = notes.join(' ');
  fillTable(document.getElementById('entry-table'), ['Date', 'Topic', 'Trap', 'First', 'Rewrite'],
    d.entries.map((e) => [e.dateLabel, SCENARIO_LABELS[e.scenarioType] || e.scenarioType, show(e.trapLabel), show(e.first), `${show(e.rewrite)}${e.corrected ? ' ✎' : ''}`]));
  document.getElementById('dash').hidden = false;
}).catch((e) => { document.getElementById('load-error').textContent = e.message; });
