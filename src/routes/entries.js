const express = require('express');
const { Entry } = require('../models');
const { SCENARIO_TYPES } = require('../constants/enums');
const { requireRole } = require('../middleware/auth');
const { runSafetyCheck } = require('../safety/check');

const router = express.Router();
router.use(requireRole('learner'));

// What the learner sees for each status. "safety_stop" is never shown by name.
const LEARNER_STATUS = {
  waiting: 'Waiting for your coach',
  question_sent: 'Your coach sent a question',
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
    res.status(201).json({
      entry: { id: entry._id, status: entry.status },
      redirect: paused ? '/learner/paused' : '/learner',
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

module.exports = router;
