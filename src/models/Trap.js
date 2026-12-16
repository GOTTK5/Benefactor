const mongoose = require('mongoose');

const trapSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  plainLabel: { type: String, required: true }, // shown to A and B
  formalName: { type: String, default: null }, // shown to A only
  definition: { type: String, required: true },
  // "system" or a coach's id (as a string).
  addedBy: { type: String, default: 'system' },
});

module.exports = mongoose.model('Trap', trapSchema);
