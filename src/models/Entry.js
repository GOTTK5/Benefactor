const mongoose = require('mongoose');
const { SCENARIO_TYPES, ENTRY_STATUSES } = require('../constants/enums');

// B's first draft.
const entrySchema = new mongoose.Schema({
  learnerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  coachId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  scenarioType: { type: String, enum: SCENARIO_TYPES, required: true },
  thoughtText: { type: String, required: true, trim: true, maxlength: 2000 },
  reasonsText: { type: String, required: true, trim: true, maxlength: 2000 },
  status: { type: String, enum: ENTRY_STATUSES, default: 'waiting' },
  // Coaching round in progress (or the last one finished). Up to MAX_ROUNDS per thought:
  // each round = one coach question + one learner rewrite.
  round: { type: Number, min: 1, max: 3, default: 1 },
  createdAt: { type: Date, default: Date.now },
});

entrySchema.statics.TEXT_MAX = 2000;
entrySchema.statics.MAX_ROUNDS = 3;

module.exports = mongoose.model('Entry', entrySchema);
