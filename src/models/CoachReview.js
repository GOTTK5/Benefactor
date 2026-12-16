const mongoose = require('mongoose');

const coachReviewSchema = new mongoose.Schema({
  entryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Entry', required: true, index: true },
  coachId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  highlightedText: { type: String, required: true },
  trapKey: { type: String, required: true },
  intendedNotice: { type: String, required: true }, // private to A
  privateNote: { type: String, default: '' }, // private to A
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('CoachReview', coachReviewSchema);
