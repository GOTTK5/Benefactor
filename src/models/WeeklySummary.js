const mongoose = require('mongoose');

const weeklySummarySchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  weekStart: { type: String, required: true }, // Monday, "YYYY-MM-DD"
  daysLogged: { type: Number, default: 0 },
  avgMood: { type: Number, default: null },
  avgSleep: { type: Number, default: null },
  exerciseDays: { type: Number, default: 0 },
  changeVsLastWeek: {
    moodPct: { type: Number, default: null },
    sleepPct: { type: Number, default: null },
  },
  // Themes and counts only, never raw note text.
  noteThemes: [{ _id: false, theme: String, count: Number }],
});
weeklySummarySchema.index({ userId: 1, weekStart: 1 }, { unique: true });

module.exports = mongoose.model('WeeklySummary', weeklySummarySchema);
