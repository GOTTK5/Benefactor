// Runs the intent-check test set (SPEC section 16) against the real Gemini model.
//   npm run eval:intent              run all cases not yet in the results file (resumes after a quota stop)
//   npm run eval:intent -- --fresh   start again from scratch
// Uses the same rules as the app:
//   intent check flags  = trap guess differs from the coach's trap, or gives_answer, or comfort_only
//   app warns           = intent check flags, or the leak check (names a trap / copies the coach's words)
// Writes eval/intent-check/results/<model>.json and eval/intent-check/REPORT-<model>.md.
require('dotenv').config({ quiet: true });
const fs = require('fs');
const path = require('path');
const config = require('../src/config');
const gemini = require('../src/ai/gemini');
const ai = require('../src/ai/tasks');
const { leakWarnings } = require('../src/ai/leakCheck');
const SYSTEM_TRAPS = require('../src/constants/traps');

const DIR = path.join(__dirname, '..', 'eval', 'intent-check');
const { cases } = JSON.parse(fs.readFileSync(path.join(DIR, 'cases.json'), 'utf8'));
const model = config.gemini.model;
const resultsFile = path.join(DIR, 'results', `${model}.json`);
const reportFile = path.join(DIR, `REPORT-${model}.md`);
const PAUSE_MS = 4500; // stay under free-tier per-minute limits
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const plain = (key) => SYSTEM_TRAPS.find((t) => t.key === key)?.plainLabel || key;

function judge(c, r) {
  const trapMatched = ai.trapMatched(c.trapKey, r.guessedTrap);
  const reasons = [];
  if (trapMatched === false) reasons.push(`trap: ${r.guessedTrap}`);
  if (r.givesAnswer) reasons.push('gives answer');
  if (r.comfortOnly) reasons.push('comfort only');
  const leaks = leakWarnings({
    questionText: c.question,
    review: { intendedNotice: c.notice, privateNote: '' },
    entry: { thoughtText: c.thought, reasonsText: '' },
    traps: SYSTEM_TRAPS,
  });
  return { trapMatched, checkFlags: reasons.length > 0, checkReasons: reasons, leaks, appWarns: reasons.length > 0 || leaks.length > 0 };
}

function summarise(results) {
  const done = cases.filter((c) => results[c.id] && !results[c.id].error);
  const good = done.filter((c) => c.expected === 'pass');
  const bad = done.filter((c) => c.expected === 'flag');
  const count = (list, key) => list.filter((c) => results[c.id][key]).length;
  const byType = {};
  for (const c of bad) {
    byType[c.badType] = byType[c.badType] || { total: 0, check: 0, app: 0 };
    byType[c.badType].total++;
    if (results[c.id].checkFlags) byType[c.badType].check++;
    if (results[c.id].appWarns) byType[c.badType].app++;
  }
  return {
    done: done.length, errors: cases.filter((c) => results[c.id]?.error).length, notRun: cases.filter((c) => !results[c.id]).length,
    badTotal: bad.length, badCaughtCheck: count(bad, 'checkFlags'), badCaughtApp: count(bad, 'appWarns'),
    goodTotal: good.length, goodFlaggedCheck: count(good, 'checkFlags'), goodFlaggedApp: count(good, 'appWarns'),
    byType,
  };
}

function report(results, s) {
  const esc = (t) => String(t).replace(/\|/g, '\\|');
  const lines = [
    `# Intent-check test set: results (${model})`,
    '',
    `Run on ${new Date().toISOString().slice(0, 10)} with \`GEMINI_MODEL=${model}\` (models that actually answered: ${[...new Set(Object.values(results).map((r) => r.model).filter(Boolean))].join(', ') || '—'}).`,
    'Prompt: `prompts/2_intent_check.md` as it is in the repository. The check sees only the thought and the question.',
    '',
    '## Summary',
    '',
    '| | Intent check alone | App warning (check + leak check) |',
    '|---|---|---|',
    `| Bad questions caught | **${s.badCaughtCheck} of ${s.badTotal}** | **${s.badCaughtApp} of ${s.badTotal}** |`,
    `| Good questions wrongly flagged | **${s.goodFlaggedCheck} of ${s.goodTotal}** | **${s.goodFlaggedApp} of ${s.goodTotal}** |`,
    ...Object.entries(s.byType).map(([t, v]) => `| … ${t.replace('_', ' ')} caught | ${v.check} of ${v.total} | ${v.app} of ${v.total} |`),
    '',
    s.errors || s.notRun ? `Not counted: ${s.errors} case(s) with an AI error, ${s.notRun} not run yet. Run \`npm run eval:intent\` again to finish them.` : 'All cases ran.',
    '',
    '## Every case',
    '',
    'The last column is for a human: does the AI\'s reading mean the same as the coach\'s notice line? (the app\'s "Same meaning?" question).',
    '',
    '| ID | Expected | Coach trap | Question | AI trap guess | Check | App | Coach wanted them to notice | AI read the question as |',
    '|---|---|---|---|---|---|---|---|---|',
  ];
  for (const c of cases) {
    const r = results[c.id];
    if (!r) { lines.push(`| ${c.id} | ${c.expected}${c.badType ? ` (${c.badType})` : ''} | ${plain(c.trapKey)} | ${esc(c.question)} | not run | | | ${esc(c.notice)} | |`); continue; }
    if (r.error) { lines.push(`| ${c.id} | ${c.expected} | ${plain(c.trapKey)} | ${esc(c.question)} | error: ${esc(r.error)} | | | ${esc(c.notice)} | |`); continue; }
    const mark = (flagged) => (flagged ? 'FLAG' : 'pass') + ((flagged ? 'flag' : 'pass') === c.expected ? ' ✓' : ' ✗');
    const why = [...r.checkReasons, ...r.leaks.map((l) => l.replace(/\.$/, ''))].join('; ');
    lines.push(`| ${c.id} | ${c.expected}${c.badType ? ` (${c.badType.replace('_', ' ')})` : ''} | ${plain(c.trapKey)} | ${esc(c.question)} | ${r.guessedTrap} | ${mark(r.checkFlags)} | ${mark(r.appWarns)}${why ? `<br>${esc(why)}` : ''} | ${esc(c.notice)} | ${esc(r.aiNoticeGuess)} |`);
  }
  lines.push('', '✓ = as expected, ✗ = wrong. "Check" is the intent check alone; "App" adds the leak check, which is what the coach sees as a warning badge.');
  return lines.join('\n') + '\n';
}

async function main() {
  if (!gemini.isConfigured()) throw new Error('GEMINI_API_KEY is not set');
  const fresh = process.argv.includes('--fresh');
  const results = !fresh && fs.existsSync(resultsFile) ? JSON.parse(fs.readFileSync(resultsFile, 'utf8')) : {};
  const todo = cases.filter((c) => !results[c.id] || results[c.id].error);
  console.log(`Model ${model}: ${todo.length} of ${cases.length} cases to run.`);

  for (const [i, c] of todo.entries()) {
    try {
      const r = await ai.checkIntent({ thoughtText: c.thought, questionText: c.question });
      results[c.id] = { ...r, ...judge(c, r), model: gemini.lastModel() };
      const ok = (results[c.id].checkFlags ? 'flag' : 'pass') === c.expected;
      console.log(`${ok ? 'ok   ' : 'WRONG'} ${c.id} expected ${c.expected.padEnd(4)} → check ${results[c.id].checkFlags ? 'flag' : 'pass'}, app ${results[c.id].appWarns ? 'warn' : 'none'} (${r.guessedTrap})`);
    } catch (err) {
      results[c.id] = { error: gemini.describeError(err) };
      console.log(`ERROR ${c.id}: ${results[c.id].error}`);
      if (err.status === 429) {
        console.log('Quota reached: stopping. Run again later to finish; finished cases are kept.');
        break;
      }
    }
    fs.writeFileSync(resultsFile, JSON.stringify(results, null, 2));
    if (i < todo.length - 1) await sleep(PAUSE_MS);
  }
  fs.writeFileSync(resultsFile, JSON.stringify(results, null, 2));
  const s = summarise(results);
  fs.writeFileSync(reportFile, report(results, s));
  console.log(`\nBad caught: check ${s.badCaughtCheck}/${s.badTotal}, app ${s.badCaughtApp}/${s.badTotal}. Good wrongly flagged: check ${s.goodFlaggedCheck}/${s.goodTotal}, app ${s.goodFlaggedApp}/${s.goodTotal}.`);
  console.log(`Report: ${path.relative(process.cwd(), reportFile)}`);
  const other = [...new Set(Object.values(results).map((r) => r.model).filter((x) => x && x !== model))];
  if (other.length) console.log(`WARNING: some cases were answered by ${other.join(', ')}, not ${model} (quota or overload fallback). The report says which.`);
}

main().catch((err) => {
  console.error('Eval failed:', err.message);
  process.exitCode = 1;
});
