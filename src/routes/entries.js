const express = require('express');
const mongoose = require('mongoose');
const { Entry, Question, Rewrite, CoachReview } = require('../models');
const TOOLS = require('../constants/tools');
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
  rewritten: 'With your coach',
  scored: 'Done',
  safety_stop: 'Paused',
};

const clean = (v) => (typeof v === 'string' ? v.trim() : '');

// The safety check couldn't run (e.g. Google's AI is busy). Nothing is saved; the learner's text
// stays in the box so they can send it again.
const SAFETY_UNAVAILABLE = "We couldn't run the safety check just now, so nothing was sent. Your text is still here: please try again in a minute.";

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
    if (safety.status === 'unavailable') return res.status(503).json({ error: SAFETY_UNAVAILABLE });
    const paused = safety.status === 'crisis';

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
        round: e.round || 1,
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

// The rounds B may see: only approved, sent questions, and B's own rewrites. Never the AI draft,
// the intent check, or anything from the coach's review.
async function learnerRounds(entryId) {
  const [questions, rewrites, toolPicks] = await Promise.all([
    Question.find({ entryId, coachApproved: true, sentAt: { $ne: null } }, { finalText: 1, sentAt: 1, round: 1 }).lean(),
    Rewrite.find({ entryId }, { text: 1, createdAt: 1, round: 1 }).lean(),
    // Only the thinking tool is read from the coach's review: never their notes, trap or highlight.
    CoachReview.find({ entryId, toolKey: { $ne: null } }, { round: 1, toolKey: 1 }).lean(),
  ]);
  return questions
    .sort((a, b) => (a.round || 1) - (b.round || 1))
    .map((q) => {
      const r = rewrites.find((x) => (x.round || 1) === (q.round || 1));
      const pick = toolPicks.find((t) => (t.round || 1) === (q.round || 1));
      const tool = pick && TOOLS.find((t) => t.key === pick.toolKey);
      return {
        round: q.round || 1,
        tool: tool ? { title: tool.title, text: tool.text } : null,
        questions: q.finalText.split('\n').filter(Boolean),
        sentAt: q.sentAt,
        rewrite: r ? { text: r.text, createdAt: r.createdAt } : null,
      };
    });
}

// Reflect screen: B's own entry, and each round so far (question + B's new version).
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
    const all = await learnerRounds(entry._id);
    const current = all.find((r) => r.round === (entry.round || 1));
    res.json({
      ...base,
      round: entry.round || 1,
      maxRounds: Entry.MAX_ROUNDS,
      rounds: all,
      canRewrite: entry.status === 'question_sent' && Boolean(current) && !current.rewrite,
      // Older screens: the first question and the latest rewrite.
      question: all[0] ? { questions: all[0].questions, sentAt: all[0].sentAt } : null,
      rewrite: [...all].reverse().find((r) => r.rewrite)?.rewrite || null,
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
      return res.status(409).json({ error: entry.status === 'waiting' ? 'Your coach has not sent a question yet' : 'You have already answered this question' });
    }

    const text = clean(req.body.text);
    if (!text) return res.status(400).json({ error: 'Write your thought again before sending' });
    if (text.length > Entry.TEXT_MAX) return res.status(400).json({ error: `Keep it under ${Entry.TEXT_MAX} characters` });

    const safety = await runSafetyCheck([text]);
    if (safety.status === 'unavailable') return res.status(503).json({ error: SAFETY_UNAVAILABLE });
    const paused = safety.status === 'crisis';

    // One rewrite per round: the unique index stops a second one, even if two arrive at once.
    try {
      await Rewrite.create({ entryId: entry._id, round: entry.round || 1, text });
    } catch (err) {
      if (err.code === 11000) return res.status(409).json({ error: 'You have already answered this question' });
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
