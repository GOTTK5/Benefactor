const mongoose = require('mongoose');

const questionSchema = new mongoose.Schema({
  // One question per entry per round. Regenerate replaces the draft and counts an attempt.
  entryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Entry', required: true },
  round: { type: Number, min: 1, max: 3, default: 1 },
  reviewId: { type: mongoose.Schema.Types.ObjectId, ref: 'CoachReview', required: true },
  aiDraftText: { type: String, required: true }, // 1-2 questions, one per line
  generatedAt: { type: Date, default: Date.now },
  intentCheck: {
    guessedTrap: String,
    aiNoticeGuess: String,
    trapMatched: { type: Boolean, default: null }, // null when A picked "other"
    givesAnswer: Boolean,
    comfortOnly: Boolean,
    coachSaysNoticeMatches: { type: Boolean, default: null },
    // True between writing the question and finishing the meaning check (they run as two steps,
    // so the coach can read the question while the check runs). Can't be sent while true.
    pending: { type: Boolean, default: false },
    attempts: { type: Number, default: 1 },
  },
  // Before approval: the coach's edited version, if any. B may only see it once
  // coachApproved is true and sentAt is set.
  finalText: { type: String, default: null, maxlength: 600 },
  coachApproved: { type: Boolean, default: false },
  sentAt: { type: Date, default: null },
  // Every "Do the two boxes say the same thing?" answer, one per version: what the coach said and
  // whether the AI meaning check had warned. Kept across new versions; counted on the dashboard.
  checkLog: [{
    _id: false,
    attempt: Number,
    aiWarned: Boolean,
    coachSays: Boolean,
    answeredAt: Date,
  }],
});

questionSchema.index({ entryId: 1, round: 1 }, { unique: true });
questionSchema.statics.TEXT_MAX = 600;

module.exports = mongoose.model('Question', questionSchema);
