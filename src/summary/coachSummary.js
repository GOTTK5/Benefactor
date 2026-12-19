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
// "22, a college student." Fixed lists only (SPEC 7a), so nothing here can identify anyone.
const OCCUPATION_PHRASES = {
  'student/college': 'a college student', 'student/postgraduate': 'a postgraduate student',
  'job_seeking/fresher': 'looking for their first job', 'job_seeking/career_change': 'changing careers',
};
const TOPIC_PHRASES = { study: 'studying', work: 'work', relationship: 'a relationship', money: 'money', other: 'something else' };
const pct = (n) => (n == null ? null : n === 0 ? 'same as last week' : `${n > 0 ? 'up' : 'down'} ${Math.abs(Math.round(n))}% on last week`);

function occupationPhrase(occupation) {
  if (!occupation?.category) return null;
  const key = `${occupation.category}/${occupation.detail}`;
  if (OCCUPATION_PHRASES[key]) return OCCUPATION_PHRASES[key];
  if (occupation.category === 'working') return occupation.detail && occupation.detail !== 'other' ? `working in ${occupation.detail}` : 'working';
  if (occupation.category === 'student') return 'a student';
  if (occupation.category === 'job_seeking') return 'looking for work';
  return null;
}

function whyNow({ episode, entryDate }) {
  if (!episode) return 'No recent dip in mood. They chose to write this on their own.';
  const ongoing = episode.status === 'open' || episode.endDate >= entryDate;
  const reason = episode.userReason ? REASON_LABELS[episode.userReason] : undefined;
  const reasonText =
    reason === undefined ? "They haven't said why." : reason === null ? 'They chose not to say why.' : `They say it's mostly about ${reason}.`;
  return ongoing
    ? `Mood has been low ${episode.days} days in a row (since ${shortDate(episode.startDate)}). ${reasonText}`
    : `Written just after a low-mood stretch of ${episode.days} days (from ${shortDate(episode.startDate)}). ${reasonText}`;
}

function weekCompare({ week, prevWeek }) {
  if (!week || !week.daysLogged) return 'No check-ins this week yet.';
  const parts = [];
  if (week.avgMood != null) {
    const ch = pct(week.changeVsLastWeek?.moodPct);
    parts.push(`Mood ${week.avgMood}/5${ch ? `, ${ch}` : ''}.`);
  }
  if (week.avgSleep != null) {
    const ch = pct(week.changeVsLastWeek?.sleepPct);
    parts.push(`Sleep ${week.avgSleep} h a night${ch ? `, ${ch}` : ''}.`);
  }
  parts.push(`Exercised ${week.exerciseDays} of ${week.daysLogged} days${prevWeek?.daysLogged ? ` (last week ${prevWeek.exerciseDays} of ${prevWeek.daysLogged})` : ''}.`);
  if (!prevWeek?.daysLogged) parts.push('No check-ins last week to compare with.');
  const themes = (week.noteThemes || []).slice(0, 3);
  if (themes.length) parts.push(`Their notes mention ${themes.map((t) => `${t.theme} (${t.count}×)`).join(', ')}.`);
  return parts.join(' ');
}

const LINK_PHRASES = {
  'sleep → mood': { positive: 'On nights they sleep more, their mood tends to be higher', negative: 'On nights they sleep more, their mood tends to be lower' },
  'movement → mood': { positive: 'On days they move their body, their mood tends to be higher', negative: 'On days they move their body, their mood tends to be lower' },
};

function linkFound({ relationship }) {
  if (!relationship) return 'No clear link in their check-ins yet (it needs at least a week of data and a clear pattern).';
  const direction = relationship.direction || (relationship.strength < 0 ? 'negative' : 'positive');
  const phrase = LINK_PHRASES[relationship.pair]?.[direction] || `${relationship.pair}: these tend to move together`;
  const level = `${relationship.confidence[0].toUpperCase()}${relationship.confidence.slice(1)}`;
  return `${phrase}. ${level} confidence, from ${relationship.daysOfData} days of check-ins. A pattern, not proof of cause.`;
}

function profile({ age, occupation, scenarioType }) {
  const who = [age != null ? `${age}` : null, occupationPhrase(occupation)].filter(Boolean).join(', ');
  return `${who ? `${who[0].toUpperCase()}${who.slice(1)}. ` : ''}This thought is about ${TOPIC_PHRASES[scenarioType] || scenarioType}.`;
}

// history: { tagged: [{ trapLabel, count, lastDate }], caughtAlone: { caught, of } | null }
function coachingHistory({ history }) {
  if (!history.tagged.length) return "This is the first thought you're reviewing for them.";
  const list = history.tagged.map((t) => `${t.trapLabel} (${t.count}×, last ${shortDate(t.lastDate)})`).join('; ');
  const since = history.caughtAlone && history.caughtAlone.of
    ? ` Since you started, they spotted their own pattern in ${history.caughtAlone.caught} of ${history.caughtAlone.of} first versions.`
    : ' No confirmed scores since then yet.';
  return `You've tagged: ${list}.${since}`;
}

// Key numbers for the chips at the top of the summary.
function composeFacts({ week, episode, entryDate, history }) {
  const ongoing = episode && (episode.status === 'open' || episode.endDate >= entryDate);
  return {
    mood: week?.avgMood ?? null,
    moodPct: week?.changeVsLastWeek?.moodPct ?? null,
    sleep: week?.avgSleep ?? null,
    sleepPct: week?.changeVsLastWeek?.sleepPct ?? null,
    exerciseDays: week?.daysLogged ? week.exerciseDays : null,
    daysLogged: week?.daysLogged || 0,
    lowMoodDays: ongoing ? episode.days : null,
    caughtAlone: history?.caughtAlone?.of ? history.caughtAlone : null,
    // Coaching so far, as a list for the coach's screen.
    pastTraps: (history?.tagged || []).map((t) => ({ trapLabel: t.trapLabel, count: t.count, lastDate: t.lastDate })),
  };
}

// One tip on how to pitch the question: tone and approach only, never which trap it is.
function composeTip({ week, episode, entryDate, history }) {
  const ongoing = episode && (episode.status === 'open' || episode.endDate >= entryDate);
  const c = history?.caughtAlone;
  if (ongoing) return 'Their mood has been low for a few days. Keep the question short and gentle, about one small, concrete thing.';
  if (!history?.tagged?.length) return "This is your first review for them. One simple question about something concrete they wrote works best.";
  if (c && c.of >= 2 && c.caught / c.of >= 0.5) return 'They often spot their own patterns now. A light nudge may be enough: ask, and let them do the work.';
  if (week?.avgMood >= 3.5 && (week.changeVsLastWeek?.moodPct ?? 0) >= 0) return "They're having a steadier week. You can ask them to look at both sides more fully.";
  return 'Ask about something concrete they wrote: a fact, a past example, or another way to see it.';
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
  // One trap per thought: the one chosen in round 1.
  const reviews = await CoachReview.find({ entryId: { $in: earlier.map((e) => e._id) }, round: { $in: [1, null] } }, { trapKey: 1, entryId: 1 }).lean();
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
    Relationship.find({ userId: entry.learnerId }).lean().then((rs) => rs.sort((a, b) => Math.abs(b.strength) - Math.abs(a.strength))[0] || null),
    loadHistory(entry),
  ]);
  const data = { entryDate, episode, week, prevWeek, history };
  return {
    learnerAlias: learner?.alias || 'Unknown',
    facts: composeFacts(data),
    tip: composeTip(data),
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
  if (existing && existing.facts && existing.facts.pastTraps) return existing;
  const { learnerAlias, sections, facts, tip } = await buildSummary(entry);
  if (existing) {
    // Snapshot from before key numbers, tips or the past-traps list existed: keep its sections, add the rest.
    await CoachSummary.updateOne({ _id: existing._id }, { $set: { facts, tip } });
    return { ...existing, facts, tip };
  }
  try {
    return (await CoachSummary.create({ entryId: entry._id, learnerAlias, sections, facts, tip, generatedAt: new Date() })).toObject();
  } catch (err) {
    if (err.code === 11000) return CoachSummary.findOne({ entryId: entry._id }).lean();
    throw err;
  }
}

module.exports = { composeSections, composeFacts, composeTip, buildSummary, saveSnapshot };
