const mongoose = require('mongoose');
const { EPISODE_STATUSES } = require('../constants/enums');

// The reason B gives for an episode is picked from a fixed list, so it can't carry identity.
const EPISODE_REASONS = ['study', 'work', 'relationship', 'money', 'health', 'other', 'prefer_not_to_say'];

const episodeSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  type: { type: String, required: true }, // "low_mood_streak"
  startDate: { type: String, required: true }, // "YYYY-MM-DD"
  endDate: { type: String, required: true }, // last low day so far
  days: { type: Number, required: true },
  userReason: { type: String, enum: [...EPISODE_REASONS, null], default: null },
  status: { type: String, enum: EPISODE_STATUSES, default: 'open' },
});
episodeSchema.statics.REASONS = EPISODE_REASONS;

module.exports = mongoose.model('Episode', episodeSchema);
