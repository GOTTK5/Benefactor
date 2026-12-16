const learnerId = location.pathname.split('/').pop();
const show = (v) => (v == null ? '—' : String(v));

function fillTable(table, headers, rows) {
  table.replaceChildren();
  const hr = table.insertRow();
  for (const h of headers) { const th = document.createElement('th'); th.textContent = h; hr.append(th); }
  for (const r of rows) { const tr = table.insertRow(); for (const c of r) tr.insertCell().textContent = c; }
  if (!rows.length) { const tr = table.insertRow(); const td = tr.insertCell(); td.colSpan = headers.length; td.textContent = 'Nothing yet.'; }
}

fetch(`/api/coach/learners/${learnerId}`).then((r) => (r.ok ? r.json() : Promise.reject(new Error('Learner not found')))).then((d) => {
  document.getElementById('alias').textContent = d.learner.alias;
  document.title = `Dashboard ${d.learner.alias}`;
  const labels = d.weeks.map((w) => w.label.replace('Week of ', ''));

  lineChart(document.getElementById('score-chart'), {
    labels,
    series: [
      { name: 'First draft', color: CHART_COLORS.blue, values: d.weeks.map((w) => w.firstAvg) },
      { name: 'Rewrite', color: CHART_COLORS.orange, values: d.weeks.map((w) => w.rewriteAvg) },
    ],
    yMin: 0, yMax: 3, yTicks: [0, 1, 2, 3], height: 210, ariaLabel: 'Average first-draft and rewrite score by week',
  });
  lineChart(document.getElementById('mood-chart'), {
    labels, series: [{ name: 'Average mood', color: CHART_COLORS.gray, values: d.weeks.map((w) => w.avgMood) }],
    yMin: 1, yMax: 5, yTicks: [1, 2, 3, 4, 5], height: 150, ariaLabel: 'Average mood by week',
  });

  fillTable(document.getElementById('scenario-table'), ['Scenario', 'Entries', 'First draft (avg)', 'Rewrite (avg)'],
    d.byScenario.map((s) => [SCENARIO_LABELS[s.scenarioType] || s.scenarioType, s.entries, show(s.firstAvg), show(s.rewriteAvg)]));
  fillTable(document.getElementById('trap-table'), ['Trap', 'Times tagged', 'Caught on their own (first draft)'],
    d.recurringTraps.map((t) => [t.formalName ? `${t.plainLabel} (${t.formalName})` : t.plainLabel, t.count, t.caughtAlone]));
  const notes = [];
  if (d.unconfirmed) notes.push(`${d.unconfirmed} rewritten entr${d.unconfirmed === 1 ? 'y has' : 'ies have'} scores still to check.`);
  if (d.pausedCount) notes.push(`${d.pausedCount} entr${d.pausedCount === 1 ? 'y was' : 'ies were'} paused for safety and are not counted.`);
  document.getElementById('entries-note').textContent = notes.join(' ');
  fillTable(document.getElementById('entry-table'), ['Date', 'Scenario', 'Trap', 'First draft', 'Rewrite'],
    d.entries.map((e) => [e.dateLabel, SCENARIO_LABELS[e.scenarioType] || e.scenarioType, show(e.trapLabel), show(e.first), `${show(e.rewrite)}${e.corrected ? ' (corrected)' : ''}`]));
  document.getElementById('dash').hidden = false;
}).catch((e) => { document.getElementById('load-error').textContent = e.message; });
