const mongoose = require('mongoose');

const coachReviewSchema = new mongoose.Schema({
  // One review per entry per round. A can edit it until that round's question is sent.
  entryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Entry', required: true },
  round: { type: Number, min: 1, max: 3, default: 1 },
  coachId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  highlightedText: { type: String, required: true, maxlength: 2000 }, // must be part of B's thought or reasons
  trapKey: { type: String, required: true },
  intendedNotice: { type: String, required: true, trim: true, maxlength: 300 }, // private to A
  privateNote: { type: String, default: '', trim: true, maxlength: 1000 }, // private to A
  // Optional thinking tool shown to the learner with the question (fixed list, see constants/tools.js).
  toolKey: { type: String, enum: [...require('../constants/tools').map((t) => t.key), null], default: null },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }, // a question made before this is out of date
});

coachReviewSchema.index({ entryId: 1, round: 1 }, { unique: true });
coachReviewSchema.statics.LIMITS = { intendedNotice: 300, privateNote: 1000 };

module.exports = mongoose.model('CoachReview', coachReviewSchema);
