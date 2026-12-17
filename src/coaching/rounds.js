// Coaching rounds: up to MAX_ROUNDS per thought. Each round is one approved coach question and one
// learner rewrite. Still never a chat: the learner only ever writes new versions of their own thought,
// and the coach only ever sends AI-worded, intent-checked questions.
//
// Entry status through the rounds:
//   waiting        → coach prepares round 1
//   question_sent  → learner answers round `entry.round`
//   rewritten      → coach decides: one more question (round + 1, if allowed) or finish and score
//   scored         → finished
const { Entry, Rewrite, Question } = require('../models');

const MAX_ROUNDS = Entry.MAX_ROUNDS;

// The round the coach is preparing right now, or null if there's nothing to prepare.
function workingRound(entry) {
  const round = entry.round || 1;
  if (entry.status === 'waiting') return round;
  if (entry.status === 'rewritten' && round < MAX_ROUNDS) return round + 1;
  return null;
}

// The round whose question was sent most recently (for viewing), or null.
function lastSentRound(entry) {
  if (entry.status === 'waiting') return null;
  return entry.round || 1;
}

async function latestRewrite(entryId) {
  return Rewrite.findOne({ entryId }).sort({ round: -1 }).lean();
}

// What the coach may highlight in a round: the original thought and reasons in round 1,
// the learner's latest version after that.
function highlightFields(entry, round, latest) {
  if (round <= 1 || !latest) return { thoughtText: entry.thoughtText, reasonsText: entry.reasonsText };
  return { rewriteText: latest.text };
}

// The learner text the AI works from in a round. Round 1: the thought and reasons as written.
// Later rounds: their latest version as "the thought", with the first version and the questions
// they already answered as background, so the next question builds on them instead of repeating.
async function learnerTextForRound(entry, round, latest) {
  if (round <= 1 || !latest) return { thoughtText: entry.thoughtText, reasonsText: entry.reasonsText };
  const asked = await Question.find({ entryId: entry._id, round: { $lt: round }, sentAt: { $ne: null } }).sort({ round: 1 }).lean();
  const background = [
    `This is round ${round}. Their latest version is above.`,
    `Their first version was: "${entry.thoughtText}" Their reasons: "${entry.reasonsText}"`,
    ...asked.map((q) => `Question already asked in round ${q.round}: "${q.finalText}"`),
  ].join('\n');
  return { thoughtText: latest.text, reasonsText: background };
}

module.exports = { MAX_ROUNDS, workingRound, lastSentRound, latestRewrite, highlightFields, learnerTextForRound };
