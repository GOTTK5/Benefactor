const mongoose = require('mongoose');

const coachReviewSchema = new mongoose.Schema({
  // One review per entry. A can edit it until the question is sent.
  entryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Entry', required: true, unique: true },
  coachId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  highlightedText: { type: String, required: true, maxlength: 2000 }, // must be part of B's thought or reasons
  trapKey: { type: String, required: true },
  intendedNotice: { type: String, required: true, trim: true, maxlength: 300 }, // private to A
  privateNote: { type: String, default: '', trim: true, maxlength: 1000 }, // private to A
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }, // a question made before this is out of date
});

coachReviewSchema.statics.LIMITS = { intendedNotice: 300, privateNote: 1000 };

module.exports = mongoose.model('CoachReview', coachReviewSchema);
