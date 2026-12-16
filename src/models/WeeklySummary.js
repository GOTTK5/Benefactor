const mongoose = require('mongoose');

const weeklySummarySchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  weekStart: { type: Date, required: true },
  avgMood: Number,
  avgSleep: Number,
  exerciseDays: Number,
  changeVsLastWeek: {
    moodPct: { type: Number, default: null },
    sleepPct: { type: Number, default: null },
  },
  // Themes and counts only, never raw note text.
  noteThemes: [{ _id: false, theme: String, count: Number }],
});
weeklySummarySchema.index({ userId: 1, weekStart: 1 }, { unique: true });

module.exports = mongoose.model('WeeklySummary', weeklySummarySchema);
