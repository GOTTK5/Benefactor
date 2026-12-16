const mongoose = require('mongoose');
const { EPISODE_STATUSES } = require('../constants/enums');

const episodeSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  type: { type: String, required: true }, // e.g. "low_mood_streak"
  startDate: { type: Date, required: true },
  endDate: { type: Date, default: null },
  days: Number,
  userReason: { type: String, default: '' },
  status: { type: String, enum: EPISODE_STATUSES, default: 'open' },
});

module.exports = mongoose.model('Episode', episodeSchema);
