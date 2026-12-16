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
  createdAt: { type: Date, default: Date.now },
});

entrySchema.statics.TEXT_MAX = 2000;

module.exports = mongoose.model('Entry', entrySchema);
