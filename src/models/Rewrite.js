const mongoose = require('mongoose');

const rewriteSchema = new mongoose.Schema({
  // One rewrite per entry per round, written after that round's question.
  entryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Entry', required: true },
  round: { type: Number, min: 1, max: 3, default: 1 },
  text: { type: String, required: true, trim: true, maxlength: 2000 },
  createdAt: { type: Date, default: Date.now },
});

rewriteSchema.index({ entryId: 1, round: 1 }, { unique: true });

module.exports = mongoose.model('Rewrite', rewriteSchema);
