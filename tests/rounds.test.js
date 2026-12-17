const test = require('node:test');
const assert = require('node:assert');
const { workingRound, lastSentRound, highlightFields, MAX_ROUNDS } = require('../src/coaching/rounds');

test('up to 3 rounds per thought', () => assert.equal(MAX_ROUNDS, 3));

test('which round the coach is preparing', () => {
  assert.equal(workingRound({ status: 'waiting', round: 1 }), 1);
  assert.equal(workingRound({ status: 'question_sent', round: 1 }), null); // waiting for the learner
  assert.equal(workingRound({ status: 'rewritten', round: 1 }), 2); // may ask one more
  assert.equal(workingRound({ status: 'rewritten', round: 2 }), 3);
  assert.equal(workingRound({ status: 'rewritten', round: 3 }), null); // all rounds used: finish
  assert.equal(workingRound({ status: 'scored', round: 2 }), null);
  assert.equal(workingRound({ status: 'waiting' }), 1); // older entries without a round
});

test('the last sent round, for viewing', () => {
  assert.equal(lastSentRound({ status: 'waiting', round: 1 }), null);
  assert.equal(lastSentRound({ status: 'question_sent', round: 2 }), 2);
});

test('round 1 highlights the thought and reasons; later rounds their latest version', () => {
  const entry = { thoughtText: 'T', reasonsText: 'R' };
  assert.deepEqual(highlightFields(entry, 1, null), { thoughtText: 'T', reasonsText: 'R' });
  assert.deepEqual(highlightFields(entry, 2, { text: 'New version' }), { rewriteText: 'New version' });
});
