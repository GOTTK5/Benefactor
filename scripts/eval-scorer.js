// Runs the scorer test set (eval/scorer/cases.json) against the real Gemini model.
//   npm run eval:scorer              run cases not yet in the results file (resumes after a quota stop)
//   npm run eval:scorer -- --fresh   start again
// Writes eval/scorer/results/<model>.json and eval/scorer/REPORT-<model>.md.
require('dotenv').config({ quiet: true });
const fs = require('fs');
const path = require('path');
const config = require('../src/config');
const gemini = require('../src/ai/gemini');
const ai = require('../src/ai/tasks');

const DIR = path.join(__dirname, '..', 'eval', 'scorer');
const { cases } = JSON.parse(fs.readFileSync(path.join(DIR, 'cases.json'), 'utf8'));
const model = config.gemini.model;
const resultsFile = path.join(DIR, 'results', `${model}.json`);
const reportFile = path.join(DIR, `REPORT-${model}.md`);
const CHECKS = ['namedTrap', 'bothSides', 'balanced'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function compare(c, r) {
  const per = CHECKS.map((k, i) => (c.expect[i] === 'x' ? null : c.expect[i] === r[k]));
  return { per, allRight: per.every((x) => x !== false) };
}

function report(results) {
  const done = cases.filter((c) => results[c.id] && !results[c.id].error);
  const checks = CHECKS.map((k, i) => {
    const counted = done.filter((c) => c.expect[i] !== 'x');
    return { k, right: counted.filter((c) => compare(c, results[c.id]).per[i]).length, of: counted.length };
  });
  const allRight = done.filter((c) => compare(c, results[c.id]).allRight).length;
  const label = { namedTrap: 'Notices own pattern', bothSides: 'Looks at both sides', balanced: 'Balanced ending' };
  const models = [...new Set(done.map((c) => results[c.id].model).filter(Boolean))].join(', ');
  const lines = [
    `# Scorer test set: results (${model})`,
    '',
    `Run on ${new Date().toISOString().slice(0, 10)}. Models that answered: ${models || '—'}. Prompt: \`prompts/3_scorer.md\` as it is in the repository.`,
    '',
    `**${allRight} of ${done.length} drafts scored exactly as expected.**`,
    '',
    '| Check | Agreed with the expected mark |',
    '|---|---|',
    ...checks.map((c) => `| ${label[c.k]} | ${c.right} of ${c.of} |`),
    '',
    '| ID | Draft | Expected | Got | What it tests | AI reasons |',
    '|---|---|---|---|---|---|',
  ];
  const esc = (t) => String(t).replace(/\|/g, '\\|').replace(/\n/g, ' ');
  for (const c of cases) {
    const r = results[c.id];
    if (!r || r.error) { lines.push(`| ${c.id} | ${esc(c.text)} | ${c.expect.join(' ')} | ${r ? 'error' : 'not run'} | ${c.why} | |`); continue; }
    const got = CHECKS.map((k) => r[k]).join(' ');
    const mark = compare(c, r).allRight ? '✓' : '✗';
    lines.push(`| ${c.id} | ${esc(c.text)} | ${c.expect.join(' ')} | ${got} ${mark} | ${c.why} | ${esc(CHECKS.map((k) => r.reasons[k]).join(' / '))} |`);
  }
  lines.push('', "Marks are namedTrap, bothSides, balanced. 'x' means that check isn't counted for that draft.");
  return { text: lines.join('\n') + '\n', allRight, done: done.length, checks };
}

async function main() {
  if (!gemini.isConfigured()) throw new Error('GEMINI_API_KEY is not set');
  const fresh = process.argv.includes('--fresh');
  const results = !fresh && fs.existsSync(resultsFile) ? JSON.parse(fs.readFileSync(resultsFile, 'utf8')) : {};
  const todo = cases.filter((c) => !results[c.id] || results[c.id].error);
  console.log(`Model ${model}: ${todo.length} of ${cases.length} drafts to score.`);
  for (const [i, c] of todo.entries()) {
    try {
      const r = await ai.scoreDraft({ draftType: c.draftType, draftText: c.text });
      results[c.id] = { ...r, model: gemini.lastModel() };
      console.log(`${compare(c, r).allRight ? 'ok   ' : 'WRONG'} ${c.id} expected ${c.expect.join(' ')} → got ${CHECKS.map((k) => r[k]).join(' ')} (${c.why})`);
    } catch (err) {
      results[c.id] = { error: gemini.describeError(err) };
      console.log(`ERROR ${c.id}: ${results[c.id].error}`);
      if (err.status === 429) { console.log('Quota reached: stopping. Run again later to finish.'); break; }
    }
    fs.writeFileSync(resultsFile, JSON.stringify(results, null, 2));
    if (i < todo.length - 1) await sleep(7000);
  }
  const r = report(results);
  fs.writeFileSync(reportFile, r.text);
  console.log(`\n${r.allRight} of ${r.done} drafts exactly as expected. Report: ${path.relative(process.cwd(), reportFile)}`);
}

main().catch((err) => { console.error('Eval failed:', err.message); process.exitCode = 1; });
