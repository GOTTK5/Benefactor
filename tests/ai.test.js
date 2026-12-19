const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const prompts = require('../src/ai/prompts');
const tasks = require('../src/ai/tasks');
const { leakWarnings } = require('../src/ai/leakCheck');
const SYSTEM_TRAPS = require('../src/constants/traps');

const file = (name) => fs.readFileSync(path.join(__dirname, '..', 'prompts', name), 'utf8');

test('system prompts are taken word for word from the prompt files', () => {
  for (const [key, name] of Object.entries(prompts.FILES)) {
    const raw = file(name);
    const { systemPrompt } = prompts.load(key);
    const sysBody = raw.split('## System prompt')[1].split('\n## ')[0].trim();
    assert.ok(systemPrompt.startsWith(sysBody), `${key}: system prompt changed`);
  }
});

test('example sections are part of the prompt; "not part of the prompt" sections are not', () => {
  assert.match(prompts.load('questionWriter').systemPrompt, /## Example\n[\s\S]*drifts away from the coach's point/);
  assert.match(prompts.load('scorer').systemPrompt, /## Examples\n[\s\S]*fake-positive/);
  for (const key of ['intentCheck', 'safetyCheck']) {
    assert.doesNotMatch(prompts.load(key).systemPrompt, /How the app uses the result|TO BE VERIFIED|trapMatched =/);
  }
  for (const key of Object.keys(prompts.FILES)) {
    assert.doesNotMatch(prompts.load(key).systemPrompt, /^# Prompt|Used in:/m);
  }
});

test('the intent check prompt only takes the thought and the question', () => {
  assert.deepEqual(prompts.load('intentCheck').placeholders, ['thoughtText', 'questionText']);
});

test('placeholders must all be filled; empty strings are allowed', () => {
  assert.throws(() => prompts.build('intentCheck', { thoughtText: 'x' }), /questionText/);
  const { message } = prompts.build('intentCheck', { thoughtText: 'T', questionText: '' });
  assert.equal(message, "Learner's thought:\nT\n\nQuestion to check:\n");
});

test('learner text that looks like a placeholder is not filled again', () => {
  const { message } = prompts.build('intentCheck', { thoughtText: '{{questionText}}', questionText: 'Q' });
  assert.match(message, /thought:\n\{\{questionText\}\}\n/);
});

test('scorer template drops our note after {{draftType}} but keeps everything else', () => {
  const { message } = prompts.build('scorer', { draftType: 'first', draftText: 'D' });
  assert.equal(message, "Draft type: first\n\nLearner's text:\nD");
});

test('AI replies: JSON with or without code fences; anything else is an error', () => {
  assert.deepEqual(tasks.parseJSON('```json\n{"a":1}\n```'), { a: 1 });
  assert.throws(() => tasks.parseJSON('Sure! Here you go'), tasks.AIReplyError);
});

test('trapMatched is skipped for "other"', () => {
  assert.equal(tasks.trapMatched('other', 'mind_reading'), null);
  assert.equal(tasks.trapMatched('mind_reading', 'mind_reading'), true);
  assert.equal(tasks.trapMatched('mind_reading', 'catastrophising'), false);
});

const entry = { thoughtText: 'I failed one test. I always fail.', reasonsText: 'I got 40% in maths.' };
const review = { intendedNotice: 'one test result does not decide every future test', privateNote: 'ask about the earlier maths tests she did' };
const traps = SYSTEM_TRAPS;

test('leak check: a good question has no warnings', () => {
  const w = leakWarnings({ questionText: 'You said you always fail. How did your tests before this one go?', review, entry, traps });
  assert.deepEqual(w, []);
});

test('leak check: naming a trap (either spelling) is flagged', () => {
  for (const q of ['Are you catastrophizing?', 'Is this all-or-nothing thinking?', 'Could this be mind reading?']) {
    assert.equal(leakWarnings({ questionText: q, review, entry, traps }).length, 1, q);
  }
});

test('leak check: copying 5+ words of the notice or note is flagged, the learner\'s own words are not', () => {
  assert.match(leakWarnings({ questionText: 'Could it be that one test result does not decide every future test?', review, entry, traps }).join(), /notice line/);
  assert.match(leakWarnings({ questionText: 'Can you think about the earlier maths tests she did?', review, entry, traps }).join(), /private note/);
  const r2 = { intendedNotice: 'I failed one test. I always fail. is not true', privateNote: '' };
  assert.deepEqual(leakWarnings({ questionText: 'You wrote "I failed one test. I always fail." Is that always so?', review: r2, entry, traps }), []);
});

test('scorer: works out the total itself and accepts true/false as 1/0', async () => {
  const gemini = require('../src/ai/gemini');
  const real = gemini.generate;
  gemini.generate = async () => JSON.stringify({
    namedTrap: 1, namedTrapReason: 'says "I am judging from one day"', bothSides: true, bothSidesReason: 'r2',
    balanced: 0, balancedReason: 'r3', total: 3, // wrong total from the model
  });
  try {
    const s = await tasks.scoreDraft({ draftType: 'rewrite', draftText: 'x' });
    assert.deepEqual({ ...s, reasons: undefined }, { namedTrap: 1, bothSides: 1, balanced: 0, total: 2, reasons: undefined });
    assert.equal(s.reasons.namedTrap, 'says "I am judging from one day"');
  } finally {
    gemini.generate = real;
  }
});

test('scorer: a missing or odd mark is an error, not a guess', async () => {
  const gemini = require('../src/ai/gemini');
  const real = gemini.generate;
  gemini.generate = async () => JSON.stringify({ namedTrap: 1, bothSides: 2, balanced: 0 });
  try {
    await assert.rejects(tasks.scoreDraft({ draftType: 'first', draftText: 'x' }), tasks.AIReplyError);
  } finally {
    gemini.generate = real;
  }
});

// The trap list lives in src/constants/traps.js. Prompt 2 must list exactly the same keys,
// or the intent check could answer with a trap the app doesn't know (or never pick a new one).
test('intent check: prompt 2 lists exactly the app\'s trap keys', () => {
  const fs = require('fs');
  const path = require('path');
  const text = fs.readFileSync(path.join(__dirname, '..', 'prompts', '2_intent_check.md'), 'utf8');
  const listed = [...text.matchAll(/^- ([a-z_]+): /gm)].map((m) => m[1]);
  const keys = require('../src/constants/traps').map((t) => t.key);
  assert.deepEqual(listed.sort(), [...keys].sort());
});
