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

// "Did the coach's meaning get through?" (src/coaching/meaning.js)
const { meaningStats, withAnswer } = require('../src/coaching/meaning');

test('meaning: counts first-try passes, rejections, agreement and disagreement', () => {
  const qs = [
    { sentAt: new Date(), intentCheck: { attempts: 2 }, checkLog: [{ attempt: 1, aiWarned: true, coachSays: false }, { attempt: 2, aiWarned: false, coachSays: true }] },
    { sentAt: new Date(), intentCheck: { attempts: 1 }, checkLog: [{ attempt: 1, aiWarned: true, coachSays: true }] },
    { sentAt: new Date(), intentCheck: { attempts: 1 }, checkLog: [{ attempt: 1, aiWarned: false, coachSays: true }] },
    { sentAt: null, intentCheck: { attempts: 1 }, checkLog: [{ attempt: 1, aiWarned: false, coachSays: false }] }, // not sent yet
  ];
  assert.deepEqual(meaningStats(qs), { sent: 3, firstTime: 2, avgVersions: 1.3, answers: 5, rejected: 2, agreed: 3, overruled: 1, aiMissed: 1 });
});

test('meaning: nothing recorded yet', () => {
  assert.deepEqual(meaningStats([]), { sent: 0, firstTime: 0, avgVersions: null, answers: 0, rejected: 0, agreed: 0, overruled: 0, aiMissed: 0 });
});

test('meaning: changing your answer on the same version keeps only the latest', () => {
  const log = withAnswer([{ attempt: 1, coachSays: false }], { attempt: 1, coachSays: true });
  assert.deepEqual(log, [{ attempt: 1, coachSays: true }]);
  assert.equal(withAnswer(log, { attempt: 2, coachSays: true }).length, 2);
});
