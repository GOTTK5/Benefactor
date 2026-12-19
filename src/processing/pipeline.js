// Runs after every check-in: daily summary → episodes → weekly summary → relationships.
// Plain rules, no AI (SPEC section 9).
const config = require('../config');
const { CheckIn, DailySummary, WeeklySummary, Episode } = require('../models');
const { addDays, weekStartOf } = require('../utils/dates');
const { noteThemes } = require('./themes');
const { updateRelationships } = require('./relationships');

const round1 = (n) => Math.round(n * 10) / 10;
const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const pctChange = (curr, prev) => (curr != null && prev != null && prev !== 0 ? round1(((curr - prev) / prev) * 100) : null);

function dailyFrom(checkIn) {
  return {
    mood: checkIn.mood,
    sleepHours: checkIn.sleepHours,
    exercised: Boolean(checkIn.exercised),
    flags: {
      lowMood: checkIn.mood <= config.episode.lowMoodMax,
      lowSleep: checkIn.sleepHours != null && checkIn.sleepHours < config.lowSleepHours,
    },
  };
}

// The low-mood streak that ends on `today`, from daily summaries sorted by date. Days must be
// consecutive: a day with no check-in ends the streak. → { startDate, endDate, days } or null
function currentLowMoodStreak(dailies, today) {
  const byDate = new Map(dailies.map((d) => [d.date, d]));
  let day = today;
  let days = 0;
  while (byDate.get(day)?.flags?.lowMood) {
    days++;
    day = addDays(day, -1);
  }
  return days ? { startDate: addDays(today, -(days - 1)), endDate: today, days } : null;
}

// Opens, extends or closes the low-mood episode for `today`.
async function updateEpisodes(userId, today) {
  const dailies = await DailySummary.find({ userId, date: { $gte: addDays(today, -60), $lte: today } }).lean();
  const streak = currentLowMoodStreak(dailies, today);
  const open = await Episode.findOne({ userId, type: 'low_mood_streak', status: 'open' });

  if (streak && streak.days >= config.episode.minDays) {
    // Same streak as an existing episode (even one closed when today's check-in was edited)? Reuse it.
    const same = await Episode.findOne({ userId, type: 'low_mood_streak', startDate: streak.startDate });
    if (open && (!same || !open._id.equals(same._id))) await Episode.updateOne({ _id: open._id }, { $set: { status: 'closed' } });
    if (same) {
      Object.assign(same, { endDate: streak.endDate, days: streak.days, status: 'open' });
      await same.save();
    } else {
      await Episode.create({ userId, type: 'low_mood_streak', ...streak, status: 'open' });
    }
  } else if (open) {
    // Today isn't low (or isn't part of the streak): the episode ended on its last low day.
    open.status = 'closed';
    await open.save();
  }
}

async function updateWeekly(userId, date) {
  const weekStart = weekStartOf(date);
  const weekEnd = addDays(weekStart, 6);
  const [checkIns, prev] = await Promise.all([
    CheckIn.find({ userId, date: { $gte: weekStart, $lte: weekEnd } }).lean(),
    WeeklySummary.findOne({ userId, weekStart: addDays(weekStart, -7) }).lean(),
  ]);
  const moods = checkIns.map((c) => c.mood);
  const sleeps = checkIns.map((c) => c.sleepHours).filter((s) => s != null);
  const avgMood = moods.length ? round1(avg(moods)) : null;
  const avgSleep = sleeps.length ? round1(avg(sleeps)) : null;
  await WeeklySummary.findOneAndUpdate(
    { userId, weekStart },
    {
      $set: {
        daysLogged: checkIns.length,
        avgMood,
        avgSleep,
        exerciseDays: checkIns.filter((c) => c.exercised).length,
        changeVsLastWeek: { moodPct: pctChange(avgMood, prev?.avgMood), sleepPct: pctChange(avgSleep, prev?.avgSleep) },
        noteThemes: noteThemes(checkIns.map((c) => c.note)),
      },
    },
    { upsert: true }
  );
}

async function processCheckIn(checkIn) {
  const { userId, date } = checkIn;
  await DailySummary.findOneAndUpdate({ userId, date }, { $set: { userId, date, ...dailyFrom(checkIn) } }, { upsert: true });
  await updateEpisodes(userId, date);
  await updateWeekly(userId, date);
  await updateRelationships(userId, date);
}

module.exports = { processCheckIn, currentLowMoodStreak, dailyFrom, pctChange };
