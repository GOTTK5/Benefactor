const mongoose = require('mongoose');

const rewriteSchema = new mongoose.Schema({
  // One rewrite per entry: B rewrites once, after the coach's question.
  entryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Entry', required: true, unique: true },
  text: { type: String, required: true, trim: true, maxlength: 2000 },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('Rewrite', rewriteSchema);
