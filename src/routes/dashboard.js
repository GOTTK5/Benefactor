// Coach's learner dashboard (SPEC section 12, screen 12; section 13).
// Main measure: first-draft scores over weeks. Mood is shown alongside, never as the main measure.
// Scores used: the coach-confirmed final score (correctedTotal ?? total).
const express = require('express');
const mongoose = require('mongoose');
const config = require('../config');
const { User, Entry, Score, CoachReview, Trap, WeeklySummary, Question } = require('../models');
const { meaningStats } = require('../coaching/meaning');
const { requireRole } = require('../middleware/auth');
const { getLocalDateString, weekStartOf, shortDate } = require('../utils/dates');

const router = express.Router();
router.use(requireRole('coach'));

const round1 = (n) => Math.round(n * 10) / 10;
const avgOrNull = (xs) => (xs.length ? round1(xs.reduce((a, b) => a + b, 0) / xs.length) : null);

// This coach's learners (1:1 in the demo).
router.get('/', async (req, res, next) => {
  try {
    const learners = await User.find({ role: 'learner', coachId: req.user._id }, { alias: 1 }).sort({ alias: 1 }).lean();
    res.json(learners.map((l) => ({ id: l._id, alias: l.alias })));
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Learner not found' });
    const learner = await User.findOne({ _id: req.params.id, role: 'learner', coachId: req.user._id }, { alias: 1, age: 1, occupation: 1 }).lean();
    if (!learner) return res.status(404).json({ error: 'Learner not found' });

    const entries = await Entry.find({ learnerId: learner._id, status: { $ne: 'safety_stop' } }).sort({ createdAt: 1 }).lean();
    const ids = entries.map((e) => e._id);
    const [scores, reviews, traps, weeklies, pausedCount, questions] = await Promise.all([
      Score.find({ entryId: { $in: ids } }).lean(),
      // One trap per thought: the one chosen in round 1 (follow-up rounds can tag again).
      CoachReview.find({ entryId: { $in: ids }, round: { $in: [1, null] } }, { entryId: 1, trapKey: 1 }).lean(),
      Trap.find({}).lean(),
      WeeklySummary.find({ userId: learner._id }).lean(),
      Entry.countDocuments({ learnerId: learner._id, status: 'safety_stop' }),
      Question.find({ entryId: { $in: ids } }, { sentAt: 1, 'intentCheck.attempts': 1, checkLog: 1 }).lean(),
    ]);

    const final = (s) => (s && s.coachConfirmed ? s.correctedTotal ?? s.total : null);
    const rows = entries.map((e) => {
      const date = getLocalDateString(config.timezone, e.createdAt);
      const first = scores.find((s) => String(s.entryId) === String(e._id) && s.draftType === 'first');
      const rewrite = scores.find((s) => String(s.entryId) === String(e._id) && s.draftType === 'rewrite');
      const trapKey = reviews.find((r) => String(r.entryId) === String(e._id))?.trapKey || null;
      return {
        id: e._id, date, dateLabel: shortDate(date), weekStart: weekStartOf(date), scenarioType: e.scenarioType, status: e.status,
        trapLabel: trapKey ? traps.find((t) => t.key === trapKey)?.plainLabel || trapKey : null,
        first: final(first), rewrite: final(rewrite), corrected: Boolean(first?.correctedTotal != null || rewrite?.correctedTotal != null),
        rounds: e.status === 'scored' ? e.round || 1 : null, // rounds of questions it took (finished thoughts only)
      };
    });
    const confirmed = rows.filter((r) => r.first != null);

    // Weeks: every week with an entry or a check-in, oldest first.
    const weekKeys = [...new Set([...rows.map((r) => r.weekStart), ...weeklies.filter((w) => w.daysLogged).map((w) => w.weekStart)])].sort();
    const weeks = weekKeys.map((wk) => {
      const inWeek = confirmed.filter((r) => r.weekStart === wk);
      const w = weeklies.find((x) => x.weekStart === wk);
      return {
        weekStart: wk, label: `Week of ${shortDate(wk)}`, entries: inWeek.length,
        firstAvg: avgOrNull(inWeek.map((r) => r.first)), rewriteAvg: avgOrNull(inWeek.map((r) => r.rewrite).filter((x) => x != null)),
        roundsAvg: avgOrNull(inWeek.map((r) => r.rounds).filter((x) => x != null)),
        avgMood: w ? w.avgMood : null,
      };
    });

    const byScenario = [...new Set(confirmed.map((r) => r.scenarioType))].sort().map((sc) => {
      const rs = confirmed.filter((r) => r.scenarioType === sc);
      return { scenarioType: sc, entries: rs.length, firstAvg: avgOrNull(rs.map((r) => r.first)), rewriteAvg: avgOrNull(rs.map((r) => r.rewrite).filter((x) => x != null)) };
    });

    const trapCounts = {};
    for (const r of reviews) trapCounts[r.trapKey] = (trapCounts[r.trapKey] || 0) + 1;
    const recurringTraps = Object.entries(trapCounts)
      .map(([key, count]) => {
        const t = traps.find((x) => x.key === key);
        const tagged = rows.filter((r) => r.trapLabel === (t?.plainLabel || key));
        const caughtAlone = tagged.filter((r) => {
          const s = scores.find((x) => String(x.entryId) === String(r.id) && x.draftType === 'first' && x.coachConfirmed);
          return s && (s.corrected?.namedTrap ?? s.namedTrap) === 1;
        }).length;
        return { key, plainLabel: t?.plainLabel || key, formalName: t?.formalName || null, count, caughtAlone };
      })
      .sort((a, b) => b.count - a.count);

    const caughtAloneTotal = confirmed.filter((r) => {
      const s = scores.find((x) => String(x.entryId) === String(r.id) && x.draftType === 'first' && x.coachConfirmed);
      return s && (s.corrected?.namedTrap ?? s.namedTrap) === 1;
    }).length;
    const finished = rows.filter((r) => r.rounds != null);

    res.json({
      learner: { id: learner._id, alias: learner.alias },
      maxRounds: Entry.MAX_ROUNDS,
      totals: {
        scored: confirmed.length, // thoughts with a confirmed first-version score
        caughtAlone: caughtAloneTotal, // of those, how many already noticed their own pattern
        finished: finished.length,
        roundsAvg: avgOrNull(finished.map((r) => r.rounds)),
      },
      weeks,
      byScenario,
      recurringTraps,
      meaning: meaningStats(questions), // did the coach's meaning get through, by their own answers
      entries: rows.slice().reverse(),
      unconfirmed: rows.filter((r) => r.first == null && ['rewritten', 'scored'].includes(r.status)).length,
      pausedCount,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
