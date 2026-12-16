const mongoose = require('mongoose');

// One check-in per learner per day. `date` is "YYYY-MM-DD" in the app's timezone.
const checkInSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  mood: { type: Number, min: 1, max: 5, required: true },
  sleepHours: { type: Number, min: 0, max: 24, default: null },
  exercised: { type: Boolean, default: false },
  exerciseMinutes: { type: Number, min: 0, max: 1440, default: 0 },
  note: { type: String, default: '', trim: true, maxlength: 1000 }, // raw text: never sent to the coach
  updatedAt: { type: Date, default: Date.now },
});
checkInSchema.index({ userId: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('CheckIn', checkInSchema);
