const express = require('express');
const mongoose = require('mongoose');
const config = require('../config');
const { CheckIn, Episode } = require('../models');
const { requireRole, requireConsent } = require('../middleware/auth');
const { getLocalDateString } = require('../utils/dates');
const { processCheckIn } = require('../processing/pipeline');
const { keywordCheck } = require('../safety/check');

const router = express.Router();
router.use(requireRole('learner'), requireConsent);

const today = () => getLocalDateString(config.timezone);

async function openEpisode(userId) {
  const ep = await Episode.findOne({ userId, type: 'low_mood_streak', status: 'open' }).lean();
  return ep && { id: ep._id, days: ep.days, startDate: ep.startDate, userReason: ep.userReason };
}

// Today's check-in (if any) and an open low-mood episode, for the Home screen.
router.get('/today', async (req, res, next) => {
  try {
    const date = today();
    const checkIn = await CheckIn.findOne({ userId: req.user._id, date }).lean();
    res.json({
      date,
      checkIn: checkIn && {
        mood: checkIn.mood, sleepHours: checkIn.sleepHours, exercised: checkIn.exercised,
        exerciseMinutes: checkIn.exerciseMinutes, note: checkIn.note,
      },
      episode: await openEpisode(req.user._id),
      episodeReasons: Episode.REASONS,
    });
  } catch (err) {
    next(err);
  }
});

// Save (or update) today's check-in, then update the daily/weekly summaries and episodes.
router.post('/', async (req, res, next) => {
  try {
    const b = req.body;
    const mood = Number(b.mood);
    const sleepHours = b.sleepHours === '' || b.sleepHours == null ? null : Number(b.sleepHours);
    const exercised = b.exercised === true;
    const exerciseMinutes = exercised ? Number(b.exerciseMinutes || 0) : 0;
    const note = typeof b.note === 'string' ? b.note.trim() : '';

    const errors = [];
    if (!Number.isInteger(mood) || mood < 1 || mood > 5) errors.push('Choose your mood from 1 to 5');
    if (sleepHours != null && !(sleepHours >= 0 && sleepHours <= 24)) errors.push('Sleep must be between 0 and 24 hours');
    if (!Number.isInteger(exerciseMinutes) || exerciseMinutes < 0 || exerciseMinutes > 1440) errors.push('Exercise minutes must be a whole number');
    if (note.length > 1000) errors.push('Keep the note under 1000 characters');
    if (errors.length) return res.status(400).json({ error: errors.join('. ') });

    const date = today();
    const checkIn = await CheckIn.findOneAndUpdate(
      { userId: req.user._id, date },
      { $set: { userId: req.user._id, date, mood, sleepHours, exercised, exerciseMinutes, note, updatedAt: new Date() } },
      { upsert: true, returnDocument: 'after', runValidators: true }
    );
    await processCheckIn(checkIn);

    // Notes are private and never coached, but a crisis phrase still gets the support message.
    const support = note ? keywordCheck(note).flagged : false;
    res.json({ ok: true, date, episode: await openEpisode(req.user._id), support });
  } catch (err) {
    next(err);
  }
});

// B's reason for an open episode, from a fixed list.
router.put('/episodes/:id/reason', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Not found' });
    if (!Episode.REASONS.includes(req.body.reason)) return res.status(400).json({ error: 'Choose one of the options' });
    const out = await Episode.updateOne({ _id: req.params.id, userId: req.user._id }, { $set: { userReason: req.body.reason } });
    if (!out.matchedCount) return res.status(404).json({ error: 'Not found' });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
