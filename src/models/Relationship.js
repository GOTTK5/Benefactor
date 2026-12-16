const mongoose = require('mongoose');
const { CONFIDENCE_LEVELS } = require('../constants/enums');

const relationshipSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  pair: { type: String, required: true }, // e.g. "sleep → mood"
  strength: Number,
  daysOfData: Number,
  confidence: { type: String, enum: CONFIDENCE_LEVELS, required: true },
  isSample: { type: Boolean, default: true }, // section 9: relationship discovery is assumed
});

module.exports = mongoose.model('Relationship', relationshipSchema);
