// The 5-section summary the coach sees on the Review screen (SPEC section 10).
// Rules: no name, email, photo or location; notes described, never quoted; no suggested trap;
// one screen long. Built from plain templates (no AI), and saved as a snapshot per entry.
const config = require('../config');
const { User, Entry, Episode, WeeklySummary, Relationship, CoachReview, Score, Trap, CoachSummary } = require('../models');
const { addDays, weekStartOf, getLocalDateString, shortDate } = require('../utils/dates');

const REASON_LABELS = {
  study: 'study', work: 'work', relationship: 'a relationship', money: 'money', health: 'health',
  other: 'something else', prefer_not_to_say: null,
};
const OCCUPATION_LABELS = {
  student: 'student', working: 'working', job_seeking: 'job seeking', other: 'other',
  college: 'college', postgraduate: 'postgraduate', fresher: 'fresher', career_change: 'career change',
};
const occ = (v) => OCCUPATION_LABELS[v] || v;
const pct = (n) => (n == null ? null : `${n > 0 ? 'up' : n < 0 ? 'down' : 'no change,'} ${Math.abs(Math.round(n))}%`);

function whyNow({ episode, entryDate }) {
  if (!episode) return 'No low-mood streak around this entry. The learner wrote it on their own.';
  const ongoing = episode.status === 'open' || episode.endDate >= entryDate;
  const reason = episode.userReason ? REASON_LABELS[episode.userReason] : undefined;
  const reasonText =
    reason === undefined ? 'They have not said why.' : reason === null ? 'They chose not to say why.' : `They said it is mostly about ${reason}.`;
  return `${ongoing ? 'In' : 'Just after'} a low-mood streak: ${episode.days} days in a row (from ${shortDate(episode.startDate)}). ${reasonText}`;
}

function weekCompare({ week, prevWeek }) {
  if (!week || !week.daysLogged) return 'No check-ins this week yet.';
  const parts = [];
  if (week.avgMood != null) {
    const ch = pct(week.changeVsLastWeek?.moodPct);
    parts.push(`mood ${week.avgMood}/5${ch ? ` (${ch} vs last week)` : ''}`);
  }
  if (week.avgSleep != null) {
    const ch = pct(week.changeVsLastWeek?.sleepPct);
    parts.push(`sleep ${week.avgSleep} h${ch ? ` (${ch})` : ''}`);
  }
  parts.push(`exercise on ${week.exerciseDays} of ${week.daysLogged} days${prevWeek?.daysLogged ? ` (last week ${prevWeek.exerciseDays} of ${prevWeek.daysLogged})` : ''}`);
  let text = `This week (${week.daysLogged} check-ins): ${parts.join(', ')}.`;
  if (!prevWeek?.daysLogged) text += ' No check-ins last week to compare.';
  const themes = (week.noteThemes || []).slice(0, 3);
  if (themes.length) text += ` Notes mention ${themes.map((t) => `${t.theme} ${t.count}×`).join(', ')}.`;
  return text;
}

function linkFound({ relationship }) {
  if (!relationship) return 'No link found yet.';
  const sample = relationship.isSample ? ' Sample data, for the demo.' : '';
  return `${relationship.pair} (${relationship.confidence} confidence, ${relationship.daysOfData} days of data).${sample}`;
}

function profile({ age, occupation, scenarioType }) {
  const job = occupation?.category ? `${occ(occupation.category)}${occupation.detail ? ` / ${occ(occupation.detail)}` : ''}` : 'occupation not given';
  return `Age ${age ?? 'not given'} · ${job} · this entry is about ${scenarioType}.`;
}

// history: { tagged: [{ trapLabel, count, lastDate }], caughtAlone: { caught, of } | null }
function coachingHistory({ history }) {
  if (!history.tagged.length) return 'No earlier coaching. This is the first entry you are reviewing for this learner.';
  const list = history.tagged.map((t) => `${t.trapLabel} ×${t.count} (last ${shortDate(t.lastDate)})`).join('; ');
  const since = history.caughtAlone && history.caughtAlone.of
    ? ` Since then, they noticed their own thinking pattern in ${history.caughtAlone.caught} of ${history.caughtAlone.of} first drafts (scores you confirmed).`
    : ' No confirmed first-draft scores since then yet.';
  return `Traps you tagged before: ${list}.${since}`;
}

// Pure: takes only the fields it needs, so nothing else (name, email, notes…) can end up in it.
function composeSections(data) {
  return {
    whyNow: whyNow(data),
    weekCompare: weekCompare(data),
    linkFound: linkFound(data),
    profile: profile(data),
    coachingHistory: coachingHistory(data),
  };
}

async function loadHistory(entry) {
  const earlier = await Entry.find(
    { learnerId: entry.learnerId, createdAt: { $lt: entry.createdAt }, status: { $ne: 'safety_stop' } },
    { _id: 1, createdAt: 1 }
  ).lean();
  const reviews = await CoachReview.find({ entryId: { $in: earlier.map((e) => e._id) } }, { trapKey: 1, entryId: 1 }).lean();
  if (!reviews.length) return { tagged: [], caughtAlone: null };

  const created = new Map(earlier.map((e) => [String(e._id), e.createdAt]));
  const traps = await Trap.find({}, { key: 1, plainLabel: 1 }).lean();
  const byTrap = new Map();
  for (const r of reviews) {
    const when = created.get(String(r.entryId));
    const t = byTrap.get(r.trapKey) || { count: 0, last: when, first: when };
    t.count++;
    if (when > t.last) t.last = when;
    if (when < t.first) t.first = when;
    byTrap.set(r.trapKey, t);
  }
  const tagged = [...byTrap.entries()]
    .map(([key, t]) => ({
      trapLabel: traps.find((x) => x.key === key)?.plainLabel || key,
      count: t.count,
      lastDate: getLocalDateString(config.timezone, t.last),
    }))
    .sort((a, b) => b.count - a.count);

  // "Caught alone since": first drafts written after the first tagged entry, before this one,
  // scored and confirmed by the coach, where the learner noticed their own pattern.
  const firstTag = [...byTrap.values()].reduce((m, t) => (t.first < m ? t.first : m), new Date(8.64e15));
  const after = earlier.filter((e) => e.createdAt > firstTag).map((e) => e._id);
  const scores = await Score.find({ entryId: { $in: after }, draftType: 'first', coachConfirmed: true }).lean();
  const finalNamed = (s) => (s.corrected?.namedTrap ?? s.namedTrap);
  return { tagged, caughtAlone: { caught: scores.filter((s) => finalNamed(s) === 1).length, of: scores.length } };
}

async function buildSummary(entry) {
  const entryDate = getLocalDateString(config.timezone, entry.createdAt);
  const weekStart = weekStartOf(entryDate);
  const [learner, episode, week, prevWeek, relationship, history] = await Promise.all([
    User.findById(entry.learnerId, { alias: 1, age: 1, occupation: 1 }).lean(),
    Episode.findOne({ userId: entry.learnerId, type: 'low_mood_streak', startDate: { $lte: entryDate }, endDate: { $gte: addDays(entryDate, -3) } })
      .sort({ startDate: -1 })
      .lean(),
    WeeklySummary.findOne({ userId: entry.learnerId, weekStart }).lean(),
    WeeklySummary.findOne({ userId: entry.learnerId, weekStart: addDays(weekStart, -7) }).lean(),
    Relationship.findOne({ userId: entry.learnerId }).sort({ strength: -1 }).lean(),
    loadHistory(entry),
  ]);
  return {
    learnerAlias: learner?.alias || 'Unknown',
    sections: composeSections({
      entryDate,
      episode,
      week,
      prevWeek,
      relationship,
      age: learner?.age,
      occupation: learner?.occupation,
      scenarioType: entry.scenarioType,
      history,
    }),
  };
}

// Saves the snapshot for an entry (once). Returns the saved summary.
async function saveSnapshot(entry) {
  const existing = await CoachSummary.findOne({ entryId: entry._id }).lean();
  if (existing) return existing;
  const { learnerAlias, sections } = await buildSummary(entry);
  try {
    return (await CoachSummary.create({ entryId: entry._id, learnerAlias, sections, generatedAt: new Date() })).toObject();
  } catch (err) {
    if (err.code === 11000) return CoachSummary.findOne({ entryId: entry._id }).lean();
    throw err;
  }
}

module.exports = { composeSections, buildSummary, saveSnapshot };
