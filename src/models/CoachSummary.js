const mongoose = require('mongoose');

// A saved snapshot of the 5-section summary for one entry (section 10).
const coachSummarySchema = new mongoose.Schema({
  entryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Entry', required: true, unique: true },
  learnerAlias: { type: String, required: true },
  sections: {
    whyNow: String,
    weekCompare: String,
    linkFound: String,
    profile: String,
    coachingHistory: String,
  },
  // Extra, beyond the 5 sections: key numbers shown as chips, and one tip on how to pitch the question.
  // Never a suggested trap.
  facts: { type: mongoose.Schema.Types.Mixed, default: null },
  tip: { type: String, default: null },
  generatedAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('CoachSummary', coachSummarySchema);
