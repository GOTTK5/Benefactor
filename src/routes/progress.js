// Learner Progress screen (SPEC section 12, screen 6; section 13): friendly progress only.
// The learner never sees a score, only "traps caught on your own".
const express = require('express');
const config = require('../config');
const { CheckIn, Entry, CoachReview, Score, Trap } = require('../models');
const { requireRole, requireConsent } = require('../middleware/auth');
const { getLocalDateString, addDays, weekStartOf, shortDate } = require('../utils/dates');

const router = express.Router();
router.use(requireRole('learner'), requireConsent);

const DAYS = 21;
const round1 = (n) => Math.round(n * 10) / 10;
const avg = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;

// One carefully worded insight from the learner's own check-ins, or a gentle "keep going".
// Needs at least 3 days on each side and a clear gap; says "pattern, not proof".
function insight(checkIns) {
  const split = (test, value) => {
    const yes = checkIns.filter((c) => value(c) != null && test(c)).map((c) => c.mood);
    const no = checkIns.filter((c) => value(c) != null && !test(c)).map((c) => c.mood);
    return yes.length >= 3 && no.length >= 3 ? { yes: round1(avg(yes)), no: round1(avg(no)) } : null;
  };
  const sleep = split((c) => c.sleepHours >= 7, (c) => c.sleepHours);
  if (sleep && sleep.yes - sleep.no >= 0.5) {
    return `Your mood tends to be a little better after a good night's sleep: ${sleep.yes} out of 5 on average after 7 or more hours, and ${sleep.no} after less. It's a pattern in your own check-ins, not proof that one causes the other.`;
  }
  const move = split((c) => c.exercised, (c) => c.exercised);
  if (move && move.yes - move.no >= 0.5) {
    return `Your mood tends to be a little better on days you move your body: ${move.yes} out of 5 on average, and ${move.no} on other days. It's a pattern in your own check-ins, not proof that one causes the other.`;
  }
  return "Keep checking in each day. After a few more days, you may start to see what tends to lift your mood.";
}

router.get('/', async (req, res, next) => {
  try {
    const today = getLocalDateString(config.timezone);
    const from = addDays(today, -(DAYS - 1));
    const checkIns = await CheckIn.find({ userId: req.user._id, date: { $gte: from, $lte: today } }).lean();
    const byDate = new Map(checkIns.map((c) => [c.date, c]));
    const days = [];
    for (let d = from; d <= today; d = addDays(d, 1)) {
      const c = byDate.get(d);
      days.push({ date: d, label: shortDate(d), mood: c ? c.mood : null, sleepHours: c ? c.sleepHours : null });
    }

    // "Caught on your own": first drafts (written before any coaching) where the learner already
    // noticed their own thinking pattern, as confirmed by the coach. Labelled with the trap the coach
    // tagged on that entry, in plain words.
    const entries = await Entry.find({ learnerId: req.user._id, status: { $ne: 'safety_stop' } }, { createdAt: 1 }).lean();
    const ids = entries.map((e) => e._id);
    const [scores, reviews, traps] = await Promise.all([
      Score.find({ entryId: { $in: ids }, draftType: 'first', coachConfirmed: true }).lean(),
      CoachReview.find({ entryId: { $in: ids }, round: { $in: [1, null] } }, { entryId: 1, trapKey: 1 }).lean(),
      Trap.find({}, { key: 1, plainLabel: 1 }).lean(),
    ]);
    const created = new Map(entries.map((e) => [String(e._id), e.createdAt]));
    const trapOf = new Map(reviews.map((r) => [String(r.entryId), r.trapKey]));
    const label = (key) => (key === 'other' ? 'A thinking trap' : traps.find((t) => t.key === key)?.plainLabel || 'A thinking trap');
    const caught = scores
      .filter((s) => (s.corrected?.namedTrap ?? s.namedTrap) === 1)
      .map((s) => {
        const date = getLocalDateString(config.timezone, created.get(String(s.entryId)));
        return { trapLabel: label(trapOf.get(String(s.entryId))), date, dateLabel: shortDate(date) };
      })
      .sort((a, b) => b.date.localeCompare(a.date));
    const weekStart = weekStartOf(today);
    const thisWeek = caught.filter((c) => c.date >= weekStart).length;
    // Denominators, so every number reads as "X of Y".
    const scoredDates = scores.map((s) => getLocalDateString(config.timezone, created.get(String(s.entryId))));
    const scoredThisWeek = scoredDates.filter((d) => d >= weekStart).length;

    res.json({
      days, insight: insight(checkIns), caught,
      caughtThisWeek: thisWeek, scoredThisWeek,
      caughtTotal: caught.length, scoredTotal: scores.length,
      checkInDays: days.filter((x) => x.mood != null).length, totalDays: days.length,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = { router, insight };
