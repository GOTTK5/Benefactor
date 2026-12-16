const mongoose = require('mongoose');
const { DRAFT_TYPES } = require('../constants/enums');

const bit = { type: Number, enum: [0, 1], required: true };
const optionalBit = { type: Number, enum: [0, 1, null], default: null };

// The AI's marks (namedTrap, bothSides, balanced, total) are never overwritten.
// The coach's corrections are kept next to them, so AI accuracy can be measured later.
// The score to use everywhere: correctedTotal ?? total (see finalTotal).

const scoreSchema = new mongoose.Schema({
  entryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Entry', required: true },
  draftType: { type: String, enum: DRAFT_TYPES, required: true },
  namedTrap: bit,
  bothSides: bit,
  balanced: bit,
  total: { type: Number, min: 0, max: 3, required: true },
  // One-line reason per check from the scorer (Prompt 3), shown to the coach.
  reasons: {
    namedTrap: { type: String, default: '' },
    bothSides: { type: String, default: '' },
    balanced: { type: String, default: '' },
  },
  scoredBy: { type: String, enum: ['ai'], default: 'ai' },
  scoredAt: { type: Date, default: Date.now },
  coachConfirmed: { type: Boolean, default: false },
  confirmedAt: { type: Date, default: null },
  // Set only when the coach changed at least one check.
  corrected: { namedTrap: optionalBit, bothSides: optionalBit, balanced: optionalBit },
  correctedTotal: { type: Number, min: 0, max: 3, default: null },
  selfRating: { type: Number, default: null }, // optional
});
scoreSchema.index({ entryId: 1, draftType: 1 }, { unique: true });

scoreSchema.statics.CHECKS = ['namedTrap', 'bothSides', 'balanced'];
scoreSchema.statics.finalTotal = (s) => (s.correctedTotal ?? s.total);

module.exports = mongoose.model('Score', scoreSchema);
