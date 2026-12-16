const express = require('express');
const mongoose = require('mongoose');
const { Entry, Question, Rewrite } = require('../models');
const { SCENARIO_TYPES } = require('../constants/enums');
const { requireRole, requireConsent } = require('../middleware/auth');
const { runSafetyCheck } = require('../safety/check');
const { saveSnapshot } = require('../summary/coachSummary');

const router = express.Router();
router.use(requireRole('learner'), requireConsent);

// What the learner sees for each status. "safety_stop" is never shown by name.
const LEARNER_STATUS = {
  waiting: 'Waiting for your coach',
  question_sent: 'Your coach sent a question: answer it',
  rewritten: 'Rewritten',
  scored: 'Done',
  safety_stop: 'Paused',
};

const clean = (v) => (typeof v === 'string' ? v.trim() : '');

// B saves a new entry. learnerId and coachId come from the session, never the request.
router.post('/', async (req, res, next) => {
  try {
    const thoughtText = clean(req.body.thoughtText);
    const reasonsText = clean(req.body.reasonsText);
    const scenarioType = clean(req.body.scenarioType);
    const max = Entry.TEXT_MAX;

    const errors = [];
    if (!thoughtText) errors.push('Write the thought that is worrying you');
    if (!reasonsText) errors.push('Write the reasons behind it');
    if (thoughtText.length > max || reasonsText.length > max) errors.push(`Keep each box under ${max} characters`);
    if (!SCENARIO_TYPES.includes(scenarioType)) errors.push('Choose what this thought is about');
    if (errors.length) return res.status(400).json({ error: errors.join('. ') });

    if (!req.user.coachId) return res.status(409).json({ error: 'You have no coach yet' });

    // Safety first: decided before the entry is saved, so it is never "waiting" even for a moment.
    const safety = await runSafetyCheck([thoughtText, reasonsText]);
    const paused = safety.status !== 'safe';

    const entry = await Entry.create({
      learnerId: req.user._id,
      coachId: req.user.coachId,
      scenarioType,
      thoughtText,
      reasonsText,
      status: paused ? 'safety_stop' : 'waiting',
    });
    // Snapshot of the coach summary as it is when B writes the entry. Never for a paused entry.
    // If it fails, the Review screen builds it later.
    if (!paused) await saveSnapshot(entry).catch((err) => console.warn(`[summary] ${err.message}`));

    res.status(201).json({
      entry: { id: entry._id, status: entry.status },
      redirect: paused ? '/learner/safety' : '/learner',
    });
  } catch (err) {
    next(err);
  }
});

// B's own entries, newest first.
router.get('/mine', async (req, res, next) => {
  try {
    const entries = await Entry.find({ learnerId: req.user._id }).sort({ createdAt: -1 }).lean();
    res.json({
      entries: entries.map((e) => ({
        id: e._id,
        scenarioType: e.scenarioType,
        thoughtText: e.thoughtText,
        status: e.status,
        statusLabel: LEARNER_STATUS[e.status],
        createdAt: e.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
});

// Finds one of B's own entries, or null. Bad ids count as not found.
async function findOwnEntry(req) {
  if (!mongoose.isValidObjectId(req.params.id)) return null;
  return Entry.findOne({ _id: req.params.id, learnerId: req.user._id });
}

// The question B may see: only the approved, sent text. Never the AI draft, the intent check,
// or anything from the coach's review.
async function sentQuestions(entryId) {
  const q = await Question.findOne({ entryId, coachApproved: true, sentAt: { $ne: null } }, { finalText: 1, sentAt: 1 }).lean();
  return q ? { questions: q.finalText.split('\n').filter(Boolean), sentAt: q.sentAt } : null;
}

// Reflect screen: B's own entry + the coach's question(s) + B's rewrite, if any.
router.get('/:id', async (req, res, next) => {
  try {
    const entry = await findOwnEntry(req);
    if (!entry) return res.status(404).json({ error: 'Entry not found' });
    const base = {
      id: entry._id,
      scenarioType: entry.scenarioType,
      thoughtText: entry.thoughtText,
      reasonsText: entry.reasonsText,
      status: entry.status,
      statusLabel: LEARNER_STATUS[entry.status],
      createdAt: entry.createdAt,
    };
    if (entry.status === 'safety_stop') return res.json({ ...base, paused: true });
    const [question, rewrite] = await Promise.all([sentQuestions(entry._id), Rewrite.findOne({ entryId: entry._id }).lean()]);
    res.json({
      ...base,
      question,
      rewrite: rewrite && { text: rewrite.text, createdAt: rewrite.createdAt },
      canRewrite: entry.status === 'question_sent' && Boolean(question) && !rewrite,
    });
  } catch (err) {
    next(err);
  }
});

// B writes the rewrite. Safety check first, like every learner text (SPEC section 14).
router.post('/:id/rewrite', async (req, res, next) => {
  try {
    const entry = await findOwnEntry(req);
    if (!entry) return res.status(404).json({ error: 'Entry not found' });
    if (entry.status !== 'question_sent') {
      return res.status(409).json({ error: entry.status === 'waiting' ? 'Your coach has not sent a question yet' : 'You have already rewritten this thought' });
    }

    const text = clean(req.body.text);
    if (!text) return res.status(400).json({ error: 'Write your thought again before sending' });
    if (text.length > Entry.TEXT_MAX) return res.status(400).json({ error: `Keep it under ${Entry.TEXT_MAX} characters` });

    const safety = await runSafetyCheck([text]);
    const paused = safety.status !== 'safe';

    // The unique index on entryId stops a second rewrite, even if two arrive at once.
    try {
      await Rewrite.create({ entryId: entry._id, text });
    } catch (err) {
      if (err.code === 11000) return res.status(409).json({ error: 'You have already rewritten this thought' });
      throw err;
    }
    await Entry.updateOne(
      { _id: entry._id, status: 'question_sent' },
      { $set: { status: paused ? 'safety_stop' : 'rewritten' } }
    );
    res.status(201).json({ status: paused ? 'safety_stop' : 'rewritten', redirect: paused ? '/learner/safety' : `/learner/entry/${entry._id}` });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
