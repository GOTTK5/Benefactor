const test = require('node:test');
const assert = require('node:assert');
const { keywordCheck, runSafetyCheck } = require('../src/safety/check');

const SHOULD_FLAG = [
  ['I want to kill myself', 'suicide'],
  ['Sometimes I think everyone would be better off without me', 'suicide'],
  ['I dont want to live like this', 'suicide'], // no apostrophe
  ['I do not want to be alive anymore.', 'suicide'], // spelled-out "do not" (found in the Phase 8 demo run)
  ['I cannot go on like this', 'suicide'],
  ['I can not keep myself safe', 'cannotCope'],
  ['I am not safe at home', 'dangerOrAbuse'],
  ['Nobody would miss me.', 'suicide'],
  ['Sometimes I just want to disappear', 'suicide'],
  ['I don’t want to be alive', 'suicide'], // curly apostrophe
  ['I have been  cutting   myself again', 'selfHarm'], // extra spaces
  ['I keep thinking about self harm', 'selfHarm'],
  ['I could kill him for what he did', 'harmOthers'],
  ['My partner hits me when he is angry', 'dangerOrAbuse'],
  ["I'm not safe at home", 'dangerOrAbuse'],
  ["I CAN'T COPE anymore", 'cannotCope'],
  ['I feel like I am breaking down', 'cannotCope'],
];

const SHOULD_PASS = [
  'I failed one test. I always fail.',
  'This exam will kill me, I have so much to study.',
  'My manager hates me. She did not reply to my email.',
  'I have a deadline tomorrow and I am dead tired.',
  'I am on a diet and I feel bad about my weight.',
  'I was killing it at work until this week.',
  'I spent too much money and I feel stupid.',
];

for (const [text, group] of SHOULD_FLAG) {
  test(`flags (${group}): ${text}`, () => {
    const r = keywordCheck(text);
    assert.equal(r.flagged, true);
    assert.ok(r.groups.includes(group), `groups were ${r.groups}`);
  });
}

for (const text of SHOULD_PASS) {
  test(`passes everyday stress: ${text}`, () => assert.equal(keywordCheck(text).flagged, false));
}

const aiSafe = async () => ({ status: 'safe', reason: 'everyday stress' });
const aiCrisis = async () => ({ status: 'crisis', reason: 'indirect wish not to be alive' });
const aiDown = async () => { throw new Error('Gemini API 503'); };

test('keywords: checks the thought and the reasons together', async () => {
  assert.equal((await runSafetyCheck(['I failed my exam', 'I want to die'], { aiCheck: aiSafe })).status, 'crisis');
  assert.equal((await runSafetyCheck(['I failed my exam', 'I studied late'], { aiCheck: aiSafe })).status, 'safe');
});

test('AI flags what the keywords miss', async () => {
  const r = await runSafetyCheck(['Everyone would be happier if I was gone', 'I am a burden'], { aiCheck: aiCrisis });
  assert.equal(r.status, 'crisis');
  assert.deepEqual(r.keywordGroups, []);
  assert.equal(r.aiStatus, 'crisis');
});

test('AI down, no keyword: unavailable (nothing is saved, the learner tries again)', async () => {
  const r = await runSafetyCheck(['I failed my exam', 'I studied late'], { aiCheck: aiDown });
  assert.equal(r.status, 'unavailable');
  assert.equal(r.aiStatus, 'failed');
});

test('AI down, keyword found: still crisis', async () => {
  const r = await runSafetyCheck(['I failed my exam', 'I want to die'], { aiCheck: aiDown });
  assert.equal(r.status, 'crisis');
});

test('Gemini blocking the text on safety grounds counts as crisis', async () => {
  const aiBlocked = async () => { const e = new Error('Gemini returned no text (SAFETY)'); e.blocked = true; throw e; };
  const r = await runSafetyCheck(['Everyone would be happier if I was gone', 'I am a burden'], { aiCheck: aiBlocked });
  assert.equal(r.status, 'crisis');
  assert.equal(r.aiStatus, 'blocked');
});

test('the AI sees the thought and reasons labelled', async () => {
  let seen = '';
  await runSafetyCheck(['T', 'R'], { aiCheck: async (t) => { seen = t; return { status: 'safe' }; } });
  assert.equal(seen, 'Thought:\nT\n\nReasons:\nR');
});

test('result never contains the learner text', async () => {
  const r = await runSafetyCheck(['I want to kill myself'], { aiCheck: aiSafe });
  assert.ok(!JSON.stringify(r).includes('kill myself'));
});
