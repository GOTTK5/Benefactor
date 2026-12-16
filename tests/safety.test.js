const test = require('node:test');
const assert = require('node:assert');
const { keywordCheck, runSafetyCheck } = require('../src/safety/check');

const SHOULD_FLAG = [
  ['I want to kill myself', 'suicide'],
  ['Sometimes I think everyone would be better off without me', 'suicide'],
  ['I dont want to live like this', 'suicide'], // no apostrophe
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

test('checks the thought and the reasons together', async () => {
  assert.equal((await runSafetyCheck('I failed my exam', 'I want to die')).status, 'crisis');
  assert.equal((await runSafetyCheck('I failed my exam', 'I studied late')).status, 'safe');
});

test('result never contains the learner text', async () => {
  const r = await runSafetyCheck('I want to kill myself');
  assert.ok(!JSON.stringify(r).includes('kill myself'));
});
