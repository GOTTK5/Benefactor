// Checks the shape of the intent-check test set, so a broken case can't silently skew the results.
const test = require('node:test');
const assert = require('node:assert');
const { cases } = require('../eval/intent-check/cases.json');
const SYSTEM_TRAPS = require('../src/constants/traps');
const prompts = require('../src/ai/prompts');

test('about 20 cases, good and bad of every kind', () => {
  assert.ok(cases.length >= 20);
  const types = new Set(cases.filter((c) => c.expected === 'flag').map((c) => c.badType));
  for (const t of ['gives_answer', 'comfort_only', 'drifts']) assert.ok(types.has(t), t);
  assert.ok(cases.filter((c) => c.expected === 'pass').length >= 8);
});

test('every case is complete and uses a real trap', () => {
  const ids = new Set();
  for (const c of cases) {
    assert.ok(!ids.has(c.id), `duplicate ${c.id}`);
    ids.add(c.id);
    for (const k of ['thought', 'trapKey', 'notice', 'question']) assert.ok(c[k] && c[k].trim(), `${c.id} ${k}`);
    assert.ok(['pass', 'flag'].includes(c.expected), c.id);
    assert.ok(SYSTEM_TRAPS.some((t) => t.key === c.trapKey && t.key !== 'other'), `${c.id} trap`);
    if (c.expected === 'flag') assert.ok(c.badType, `${c.id} badType`);
  }
});

test('no case reuses a thought from the prompts\' own examples', () => {
  const promptText = ['questionWriter', 'intentCheck'].map((k) => prompts.load(k).systemPrompt).join('\n').toLowerCase();
  for (const c of cases) assert.ok(!promptText.includes(c.thought.toLowerCase().slice(0, 30)), c.id);
});
