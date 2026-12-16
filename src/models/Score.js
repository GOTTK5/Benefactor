const mongoose = require('mongoose');
const { DRAFT_TYPES } = require('../constants/enums');

const bit = { type: Number, enum: [0, 1], required: true };

const scoreSchema = new mongoose.Schema({
  entryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Entry', required: true },
  draftType: { type: String, enum: DRAFT_TYPES, required: true },
  namedTrap: bit,
  bothSides: bit,
  balanced: bit,
  total: { type: Number, min: 0, max: 3, required: true },
  scoredBy: { type: String, enum: ['ai'], default: 'ai' },
  coachConfirmed: { type: Boolean, default: false },
  correctedTotal: { type: Number, min: 0, max: 3, default: null },
  selfRating: { type: Number, default: null }, // optional
});
scoreSchema.index({ entryId: 1, draftType: 1 }, { unique: true });

module.exports = mongoose.model('Score', scoreSchema);
