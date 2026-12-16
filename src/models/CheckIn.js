const mongoose = require('mongoose');

const checkInSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  date: { type: Date, required: true },
  mood: { type: Number, min: 1, max: 5, required: true },
  sleepHours: { type: Number, min: 0, max: 24 },
  exercised: { type: Boolean, default: false },
  exerciseMinutes: { type: Number, min: 0, default: 0 },
  note: { type: String, default: '' }, // raw text: never sent to the coach
});
checkInSchema.index({ userId: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('CheckIn', checkInSchema);
