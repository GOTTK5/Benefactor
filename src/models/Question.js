const mongoose = require('mongoose');

const questionSchema = new mongoose.Schema({
  entryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Entry', required: true, index: true },
  reviewId: { type: mongoose.Schema.Types.ObjectId, ref: 'CoachReview', required: true },
  aiDraftText: { type: String, required: true },
  intentCheck: {
    guessedTrap: String,
    aiNoticeGuess: String,
    trapMatched: { type: Boolean, default: null }, // null when A picked "other"
    givesAnswer: Boolean,
    comfortOnly: Boolean,
    coachSaysNoticeMatches: { type: Boolean, default: null },
    attempts: { type: Number, default: 1 },
  },
  finalText: { type: String, default: null }, // the only text B ever sees
  coachApproved: { type: Boolean, default: false },
  editedByCoach: { type: Boolean, default: false },
  sentAt: { type: Date, default: null },
});

module.exports = mongoose.model('Question', questionSchema);
