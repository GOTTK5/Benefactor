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
  generatedAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('CoachSummary', coachSummarySchema);
