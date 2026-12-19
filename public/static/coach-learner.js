const learnerId = location.pathname.split('/').pop();
const outOf3 = (v) => (v == null ? '—' : `${v} / 3`);
const r1 = (n) => Math.round(n * 10) / 10;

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
  const t = d.totals;

  document.getElementById('st-latest').textContent = last ? `${last.firstAvg} / 3` : '—';
  if (first && last && scored.length > 1) {
    const diff = r1(last.firstAvg - first.firstAvg);
    document.getElementById('st-change').textContent = `${diff > 0 ? '+' : ''}${diff}`;
    document.getElementById('st-change-lbl').textContent = diff === 0
      ? `points: the same as their first week (${first.firstAvg} / 3)`
      : `points ${diff > 0 ? 'higher' : 'lower'} than their first week (from ${first.firstAvg} / 3 to ${last.firstAvg} / 3)`;
  }
  document.getElementById('st-caught').textContent = `${t.caughtAlone} of ${t.scored}`;
  document.getElementById('st-rounds').textContent = t.roundsAvg != null ? `${t.roundsAvg} of ${d.maxRounds}` : '—';

  // One plain-language answer.
  let headline = "Not enough scored thoughts yet. Once you've confirmed a few scores, you'll see here whether they're improving.";
  if (scored.length >= 2) {
    const diff = last.firstAvg - first.firstAvg;
    headline = diff > 0.4
      ? `Yes, so far. In their first week, their thoughts scored ${first.firstAvg} out of 3 before any help from you. In the latest week: ${last.firstAvg} out of 3. They're doing more of the thinking on their own.`
      : diff < -0.4
        ? `Not lately. Before any help, their thoughts went from ${first.firstAvg} to ${last.firstAvg} out of 3. Check whether the topics got harder (see "Scores by topic").`
        : `About the same so far: around ${last.firstAvg} out of 3 before any help. Look at which traps keep coming up.`;
  }
  document.getElementById('headline').textContent = headline;

  // Did the coach's meaning get through? (their own yes/no answers, next to the AI check's verdict)
  const m = d.meaning;
  const stat = (num, lbl) => { const s = el('div', null, 'stat'); s.append(el('div', num, 'num'), el('div', lbl, 'lbl')); return s; };
  document.getElementById('meaning-stats').replaceChildren(
    stat(m.sent ? `${m.firstTime} of ${m.sent}` : '—', 'questions sent where the first version already kept your meaning'),
    stat(m.avgVersions != null ? `${m.avgVersions}` : '—', 'versions per sent question, on average (1 = first try)'),
    stat(m.answers ? `${m.rejected} of ${m.answers}` : '—', 'versions you said lost your meaning ("No, it\'s different")'),
    stat(m.answers ? `${m.agreed} of ${m.answers}` : '—', 'times the AI check agreed with you (no warning when you said yes, a warning when you said no)'),
  );
  document.getElementById('meaning-note').textContent = m.answers
    ? `Where you disagreed: the AI warned but you said it matched ${m.overruled} time${m.overruled === 1 ? '' : 's'}; it saw no problem but you said it didn't ${m.aiMissed} time${m.aiMissed === 1 ? '' : 's'}. Those cases show where the AI check needs work.`
    : 'No answers recorded yet.';

  document.getElementById('dash').hidden = false; // charts measure their width, so show first
  const labels = d.weeks.map((w) => w.label.replace('Week of ', ''));
  lineChart(document.getElementById('score-chart'), {
    labels,
    series: [
      { name: 'Before your questions', color: CHART_COLORS.blue, values: d.weeks.map((w) => w.firstAvg) },
      { name: 'After your questions', color: CHART_COLORS.orange, values: d.weeks.map((w) => w.rewriteAvg) },
    ],
    yMin: 0, yMax: 3, yTicks: [0, 1, 2, 3], yFormat: (v) => `${v}`, height: 230, ariaLabel: 'Average score before and after your questions, by week, out of 3',
  });
  lineChart(document.getElementById('mood-chart'), {
    labels, series: [{ name: 'Average mood', color: CHART_COLORS.gray, values: d.weeks.map((w) => w.avgMood) }],
    yMin: 1, yMax: 5, yTicks: [1, 2, 3, 4, 5], height: 170, ariaLabel: 'Average mood by week, 1 to 5',
  });

  fillTable(document.getElementById('trap-table'), ['Trap', 'Thoughts with this trap', 'They spotted it themselves'],
    d.recurringTraps.map((x) => [x.plainLabel, x.count, `${x.caughtAlone} of ${x.count}`]));
  fillTable(document.getElementById('scenario-table'), ['Topic', 'Thoughts', 'Before', 'After'],
    d.byScenario.map((s) => [SCENARIO_LABELS[s.scenarioType] || s.scenarioType, s.entries, outOf3(s.firstAvg), outOf3(s.rewriteAvg)]));

  const notes = ['Newest first. "Before" is how they first wrote it; "After" is their final version.'];
  if (d.unconfirmed) notes.push(`${d.unconfirmed} thought${d.unconfirmed === 1 ? '' : 's'} still need${d.unconfirmed === 1 ? 's' : ''} your score check.`);
  if (d.pausedCount) notes.push(`${d.pausedCount} paused for safety (not counted).`);
  document.getElementById('entries-note').textContent = notes.join(' ');
  fillTable(document.getElementById('entry-table'), ['Date', 'Topic', 'Trap', 'Before', 'After', 'Questions'],
    d.entries.map((e) => [
      e.dateLabel, SCENARIO_LABELS[e.scenarioType] || e.scenarioType, e.trapLabel || '—', outOf3(e.first),
      `${outOf3(e.rewrite)}${e.corrected ? " (you corrected the AI's score)" : ''}`, e.rounds != null ? `${e.rounds} of ${d.maxRounds}` : '—',
    ]));
}).catch((e) => { document.getElementById('load-error').textContent = e.message; });
