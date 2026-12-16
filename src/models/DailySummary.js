const mongoose = require('mongoose');

const dailySummarySchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  date: { type: String, required: true }, // "YYYY-MM-DD"
  mood: { type: Number, min: 1, max: 5 },
  sleepHours: { type: Number, default: null },
  exercised: Boolean,
  flags: {
    lowMood: { type: Boolean, default: false },
    lowSleep: { type: Boolean, default: false },
  },
});
dailySummarySchema.index({ userId: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('DailySummary', dailySummarySchema);
