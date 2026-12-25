// Edge cases: AI replies that are slightly off, and requests the app should answer with a clear 4xx.
const test = require('node:test');
const assert = require('node:assert');
const gemini = require('../src/ai/gemini');
const tasks = require('../src/ai/tasks');

function withReply(reply, fn) {
  const real = gemini.generate;
  gemini.generate = async () => JSON.stringify(reply);
  return fn().finally(() => { gemini.generate = real; });
}
const QV = { thoughtText: 't', reasonsText: 'r', scenarioType: 'study', occupationCategory: 'student', occupationDetail: 'college', highlightedText: 't', trapPlainLabel: 'x', trapDefinition: 'y', intendedNotice: 'n', privateNote: '' };

test('question writer: more than 2 questions keeps the first 2 instead of failing', () =>
  withReply({ questions: ['One?', 'Two?', 'Three?'] }, async () => assert.deepEqual(await tasks.writeQuestions(QV), ['One?', 'Two?'])));

test('question writer: a line break inside a question does not split it in two', () =>
  withReply({ questions: ['What went well\nbefore today?'] }, async () => assert.deepEqual(await tasks.writeQuestions(QV), ['What went well before today?'])));

test('question writer: no question is still an error', () =>
  withReply({ questions: [] }, () => assert.rejects(tasks.writeQuestions(QV), tasks.AIReplyError)));

test('intent check: "true"/"false" strings are read as flags', () =>
  withReply({ guessedTrap: 'overgeneralising', aiNoticeGuess: 'This question wants…', gives_answer: 'false', comfort_only: 'true' }, async () => {
    const r = await tasks.checkIntent({ thoughtText: 't', questionText: 'q' });
    assert.equal(r.givesAnswer, false);
    assert.equal(r.comfortOnly, true);
  }));

test('intent check: a missing flag is still an error', () =>
  withReply({ guessedTrap: 'other', aiNoticeGuess: 'x', gives_answer: 'maybe', comfort_only: false }, () =>
    assert.rejects(tasks.checkIntent({ thoughtText: 't', questionText: 'q' }), tasks.AIReplyError)));

test('scorer: "0"/"1" strings are read as marks', () =>
  withReply({ namedTrap: '1', bothSides: 0, balanced: true }, async () => assert.equal((await tasks.scoreDraft({ draftType: 'first', draftText: 'x' })).total, 2)));
