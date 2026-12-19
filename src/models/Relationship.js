const mongoose = require('mongoose');
const { CONFIDENCE_LEVELS } = require('../constants/enums');

const relationshipSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  pair: { type: String, required: true }, // "sleep → mood" or "movement → mood"
  strength: Number, // correlation, -1 to 1
  direction: { type: String, enum: ['positive', 'negative'] },
  daysOfData: Number,
  confidence: { type: String, enum: CONFIDENCE_LEVELS, required: true },
  computedAt: Date, // worked out from their check-ins by src/processing/relationships.js
});

module.exports = mongoose.model('Relationship', relationshipSchema);
