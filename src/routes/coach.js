const express = require('express');
const mongoose = require('mongoose');
const { Entry, User, Trap, CoachReview } = require('../models');
const { requireRole } = require('../middleware/auth');

const router = express.Router();
router.use(requireRole('coach'));

const clean = (v) => (typeof v === 'string' ? v.trim() : '');

// Finds an entry that belongs to this coach, or null. Bad ids count as not found.
async function findOwnEntry(req) {
  if (!mongoose.isValidObjectId(req.params.id)) return null;
  return Entry.findOne({ _id: req.params.id, coachId: req.user._id });
}

async function aliasMap(learnerIds) {
  const learners = await User.find({ _id: { $in: learnerIds } }, { alias: 1 }).lean();
  return new Map(learners.map((u) => [String(u._id), u.alias]));
}

// Queue: entries waiting for this coach, oldest first. Paused entries are listed
// as "Paused for safety" with no text at all (SPEC section 14).
router.get('/queue', async (req, res, next) => {
  try {
    const entries = await Entry.find(
      { coachId: req.user._id, status: { $in: ['waiting', 'safety_stop'] } },
      { learnerId: 1, scenarioType: 1, status: 1, createdAt: 1 } // never load the text here
    )
      .sort({ createdAt: 1 })
      .lean();
    const aliases = await aliasMap(entries.map((e) => e.learnerId));
    const reviewed = new Set(
      (await CoachReview.find({ entryId: { $in: entries.map((e) => e._id) } }, { entryId: 1 }).lean()).map((r) =>
        String(r.entryId)
      )
    );
    const item = (e) => ({
      id: e._id,
      learnerAlias: aliases.get(String(e.learnerId)) || 'Unknown',
      scenarioType: e.scenarioType,
      createdAt: e.createdAt,
      reviewed: reviewed.has(String(e._id)),
    });
    res.json({
      waiting: entries.filter((e) => e.status === 'waiting').map(item),
      paused: entries
        .filter((e) => e.status === 'safety_stop')
        .map((e) => ({ id: e._id, learnerAlias: aliases.get(String(e.learnerId)) || 'Unknown', createdAt: e.createdAt })),
    });
  } catch (err) {
    next(err);
  }
});

// Trap list for the dropdown. A sees the formal name too.
router.get('/traps', async (req, res, next) => {
  try {
    const traps = await Trap.find({}, { _id: 0, key: 1, plainLabel: 1, formalName: 1, definition: 1 }).lean();
    // "other" always last.
    traps.sort((a, b) => (a.key === 'other') - (b.key === 'other'));
    res.json(traps);
  } catch (err) {
    next(err);
  }
});

// One entry for the Review screen: B's text + any saved review.
router.get('/entries/:id', async (req, res, next) => {
  try {
    const entry = await findOwnEntry(req);
    if (!entry) return res.status(404).json({ error: 'Entry not found' });
    const learner = await User.findById(entry.learnerId, { alias: 1 }).lean();
    const base = { id: entry._id, learnerAlias: learner ? learner.alias : 'Unknown', status: entry.status, createdAt: entry.createdAt };

    // Paused for safety: the coach is told, but never sees the content.
    if (entry.status === 'safety_stop') return res.json({ ...base, pausedForSafety: true });

    const review = await CoachReview.findOne({ entryId: entry._id }).lean();
    res.json({
      ...base,
      scenarioType: entry.scenarioType,
      thoughtText: entry.thoughtText,
      reasonsText: entry.reasonsText,
      review: review && {
        highlightedText: review.highlightedText,
        trapKey: review.trapKey,
        intendedNotice: review.intendedNotice,
        privateNote: review.privateNote,
        createdAt: review.createdAt,
      },
    });
  } catch (err) {
    next(err);
  }
});

// Save (or update) A's review: highlighted line, trap, notice line, private note.
router.put('/entries/:id/review', async (req, res, next) => {
  try {
    const entry = await findOwnEntry(req);
    if (!entry) return res.status(404).json({ error: 'Entry not found' });
    if (entry.status === 'safety_stop') return res.status(409).json({ error: 'This entry is paused for safety' });
    if (entry.status !== 'waiting') return res.status(409).json({ error: 'The question for this entry has already been sent' });

    const highlightedText = clean(req.body.highlightedText);
    const trapKey = clean(req.body.trapKey);
    const intendedNotice = clean(req.body.intendedNotice);
    const privateNote = clean(req.body.privateNote);
    const { LIMITS } = CoachReview;

    const errors = [];
    if (!highlightedText) errors.push('Highlight a line from the entry');
    else if (!entry.thoughtText.includes(highlightedText) && !entry.reasonsText.includes(highlightedText)) {
      errors.push('The highlighted text must come from the thought or the reasons');
    }
    if (!trapKey || !(await Trap.exists({ key: trapKey }))) errors.push('Choose a thinking trap');
    if (!intendedNotice) errors.push('Write what you want the learner to notice');
    if (intendedNotice.length > LIMITS.intendedNotice) errors.push(`Keep the notice line under ${LIMITS.intendedNotice} characters`);
    if (privateNote.length > LIMITS.privateNote) errors.push(`Keep the private note under ${LIMITS.privateNote} characters`);
    if (errors.length) return res.status(400).json({ error: errors.join('. ') });

    const review = await CoachReview.findOneAndUpdate(
      { entryId: entry._id },
      {
        $set: { highlightedText, trapKey, intendedNotice, privateNote },
        $setOnInsert: { entryId: entry._id, coachId: req.user._id, createdAt: new Date() },
      },
      { upsert: true, returnDocument: 'after', runValidators: true }
    );
    res.json({ saved: true, reviewId: review._id });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
