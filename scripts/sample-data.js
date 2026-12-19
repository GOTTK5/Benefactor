// Demo sample data for learner B-104 (SPEC section 15). Run after `npm run seed`.
// Rebuilds B-104's data from scratch, dated relative to today, so the demo always looks current:
// - 20 days of check-ins (today is left for a live check-in), with an exam-week low-mood episode
// - 6 coached entries whose first drafts improve slowly (0 → 3), each with a review, an approved
//   question, a rewrite and confirmed scores (one corrected by the coach)
// - 1 new entry waiting in the coach's queue, for the live demo
// - relationships (sleep/movement → mood) found from these check-ins by the real pipeline
// Everything here is hand-written sample data. No AI calls are made. Score reasons start with
// "Sample:" so they can't be mistaken for real AI output.
require('dotenv').config({ quiet: true });
const config = require('../src/config');
const { connect, mongoose } = require('../src/db');
const m = require('../src/models');
const { processCheckIn } = require('../src/processing/pipeline');
const { saveSnapshot } = require('../src/summary/coachSummary');
const { getLocalDateString, addDays } = require('../src/utils/dates');

const TODAY = getLocalDateString(config.timezone);
const day = (n) => addDays(TODAY, -n); // n days ago
const at = (date, hourUtc) => new Date(`${date}T${String(hourUtc).padStart(2, '0')}:00:00Z`);

// mood, sleep, exercised, note — oldest first (20 days ago → yesterday). Days 14..10 ago: exam week.
const CHECKINS = [
  [20, 4, 7.5, true, 'good class today'], [19, 3, 7, false, 'first quiz result came back, not great'],
  [18, 4, 7.5, true, ''], [17, 3, 6.5, false, 'roommate seemed quiet'], [16, 3, 7, true, 'talked to my roommate'],
  [15, 3, 6, false, 'exam timetable is out'],
  [14, 2, 5, false, 'exam prep all day, so tired'], [13, 1, 4.5, false, 'could not finish the past paper'],
  [12, 2, 5, false, 'exam tomorrow'], [11, 1, 4, false, 'exam today, felt blank'], [10, 2, 5.5, false, 'one more exam'],
  [9, 3, 7, true, 'exams over'], [8, 3, 7.5, true, ''], [7, 4, 8, true, 'went for a walk with friends'],
  [6, 3, 7, false, 'spent too much money this month'], [5, 4, 7.5, true, ''], [4, 4, 8, true, 'nice day'],
  [3, 3, 6.5, false, 'results come out soon'], [2, 4, 7.5, true, ''], [1, 4, 7, true, 'feeling calmer'],
];

const s = (namedTrap, bothSides, balanced) => ({ namedTrap, bothSides, balanced });
// daysAgo, scenario, thought, reasons, highlight, trap, notice, question, rewrite, first marks, rewrite AI marks, coach correction of rewrite (or null)
const ENTRIES = [
  [19, 'study', 'I got a low mark in my first quiz. I am going to fail this whole course.', 'I got 4 out of 10. Everyone else seemed to do better.',
    'I am going to fail this whole course.', 'catastrophising', 'one quiz is a small part of the course, not the final result',
    'How much of your final grade does this one quiz count for, and what is still left in the course?',
    'Maybe I will not fail the whole course. But I am still bad at quizzes.',
    s(0, 0, 0), s(0, 1, 1), null,
    { highlight: 'I am still bad at quizzes.', trap: 'overgeneralising', notice: 'one quiz result is not the same as being bad at all quizzes',
      question: 'How did the other quizzes and tests in this course go before this one?',
      rewrite: 'The quiz was 5% of the grade and my earlier tests were fine. I did badly on this one, but there is a lot of the course left. I am worried, but failing the course is not decided yet.' }],
  [17, 'relationship', 'My roommate did not say hi this morning. She must be annoyed with me.', 'She usually says hi. I left dishes in the sink last night.',
    'She must be annoyed with me.', 'mind_reading', 'there are other reasons someone might not say hi',
    'What else might explain her not saying hi this morning, apart from being annoyed with you?',
    'She might have been tired. I still think she is annoyed with me.',
    s(0, 0, 0), s(1, 1, 0), null,
    { highlight: 'I still think she is annoyed with me.', trap: 'mind_reading', notice: 'they are still guessing; they could find out instead of assuming',
      question: 'What could you do to find out how she actually feels, instead of guessing?',
      rewrite: 'She might have been tired or in a hurry. I left the dishes, so maybe she was a bit annoyed, but I do not know that. I can just ask her.' }],
  [13, 'study', 'I could not finish the past paper in time. I am useless at exams.', 'I ran out of time on the last two questions. I studied for hours.',
    'I am useless at exams.', 'all_or_nothing', 'not finishing one practice paper does not make them useless at exams',
    'You finished most of the paper. What does that say about the parts you can already do?',
    'I finished most of the paper, so maybe I am not useless. I am just useless at timing.',
    s(0, 1, 0), s(1, 1, 0), s(1, 1, 1),
    { highlight: 'I am just useless at timing.', trap: 'all_or_nothing', notice: 'being slow on long questions is a skill gap, not being useless',
      question: 'How slow were you on the long questions compared to the time you had: completely out of time, or just a little short?',
      rewrite: 'I finished most of the paper and the first parts went fine. I am slow on the long questions, so I need to practise timing. I am not useless.' }],
  [11, 'study', 'I feel so anxious that I know I will go blank in the exam.', 'My heart was racing all morning. Last time I felt like this I forgot things.',
    'I know I will go blank in the exam.', 'emotional_reasoning', 'feeling anxious is not proof of what will happen in the exam',
    'When you have felt anxious before an exam in the past, how did the exam itself actually go?',
    'I am treating my anxiety as proof. Last term I was nervous too and I still remembered most things. I feel anxious, and I can still do okay.',
    s(1, 0, 0), s(1, 1, 1), null],
  [6, 'money', 'I spent too much this month. I am always bad with money, or maybe I am judging it all from one month.', 'I bought new headphones and ate out a lot. My savings went down.',
    'I am always bad with money', 'overgeneralising', 'one expensive month is not the same as always being bad with money',
    'How did your spending go in the months before this one?',
    'I am judging everything from one month. The two months before, I stayed in budget. This month I overspent, and I can plan next month better.',
    s(1, 1, 0), s(1, 1, 1), null],
  [3, 'study', 'My result comes out tomorrow and I am scared I failed. I know I am jumping to the worst case.', 'One exam went badly. But the other two felt fine and I practised my timing.',
    'I am scared I failed.', 'catastrophising', 'one hard exam does not mean the whole result is a fail',
    'What would a realistic result look like, given how each of the three exams went?',
    'One exam was hard, two went fine. A realistic result is a pass, maybe a lower mark in one subject. I am nervous, and that is okay.',
    s(1, 1, 1), s(1, 1, 1), null],
];

const REASONS = {
  namedTrap: ['Sample: only states the worry.', 'Sample: notices their own thinking pattern.'],
  bothSides: ['Sample: looks at one side only.', 'Sample: gives evidence for and against.'],
  balanced: ['Sample: still the extreme thought.', 'Sample: realistic, admits what is hard.'],
};
const scoreDoc = (entryId, draftType, marks, when, correction) => ({
  entryId, draftType, ...marks, total: marks.namedTrap + marks.bothSides + marks.balanced,
  reasons: Object.fromEntries(Object.keys(REASONS).map((k) => [k, REASONS[k][marks[k]]])),
  scoredBy: 'ai', scoredAt: when, coachConfirmed: true, confirmedAt: when,
  corrected: correction || { namedTrap: null, bothSides: null, balanced: null },
  correctedTotal: correction ? correction.namedTrap + correction.bothSides + correction.balanced : null,
});

async function main() {
  await connect();
  const [coach, learner] = await Promise.all([m.User.findOne({ role: 'coach' }), m.User.findOne({ alias: 'B-104' })]);
  if (!coach || !learner) throw new Error('Run `npm run seed` first (needs the coach and B-104).');
  if (!(await m.Trap.countDocuments())) throw new Error('No traps found. Run `npm run seed` first.');
  for (const M of Object.values(m)) await M.syncIndexes();

  // Wipe B-104's data.
  const oldIds = (await m.Entry.find({ learnerId: learner._id }, { _id: 1 }).lean()).map((e) => e._id);
  await Promise.all([
    m.CoachReview.deleteMany({ entryId: { $in: oldIds } }), m.Question.deleteMany({ entryId: { $in: oldIds } }),
    m.Rewrite.deleteMany({ entryId: { $in: oldIds } }), m.Score.deleteMany({ entryId: { $in: oldIds } }),
    m.CoachSummary.deleteMany({ entryId: { $in: oldIds } }),
  ]);
  await m.Entry.deleteMany({ learnerId: learner._id });
  for (const M of [m.CheckIn, m.DailySummary, m.WeeklySummary, m.Episode, m.Relationship]) await M.deleteMany({ userId: learner._id });
  learner.coachId = coach._id;
  learner.consent = { given: true, date: at(day(21), 5) };
  await learner.save();

  // Check-ins and entries in date order, so each summary snapshot sees what existed at the time.
  const entriesByDay = new Map(ENTRIES.map((e) => [e[0], e]));
  // The coach's "same meaning?" answers. Most first versions kept the meaning; in the first thought
  // the coach said no to version 1 (the AI check had warned too) and sent version 2; in the fourth,
  // the AI check warned but the coach judged the meaning had come through.
  const answer = (attempt, aiWarned, coachSays, when) => ({ attempt, aiWarned, coachSays, answeredAt: when });
  let entryNo = 0;
  for (const [n, mood, sleepHours, exercised, note] of CHECKINS) {
    const date = day(n);
    const c = await m.CheckIn.create({ userId: learner._id, date, mood, sleepHours, exercised, exerciseMinutes: exercised ? 30 : 0, note, updatedAt: at(date, 3) });
    await processCheckIn(c);
    if (n === 12) await m.Episode.updateMany({ userId: learner._id, status: 'open' }, { $set: { userReason: 'study' } });

    const e = entriesByDay.get(n);
    if (!e) continue;
    const [, scenarioType, thoughtText, reasonsText, highlightedText, trapKey, intendedNotice, question, rewriteText, first, rewriteAi, correction, round2] = e;
    const entry = await m.Entry.create({ learnerId: learner._id, coachId: coach._id, scenarioType, thoughtText, reasonsText, status: 'scored', round: round2 ? 2 : 1, createdAt: at(date, 8) });
    entryNo++;
    const r1Log = entryNo === 1 ? [answer(1, true, false, at(date, 9)), answer(2, false, true, at(date, 10))]
      : entryNo === 4 ? [answer(1, true, true, at(date, 10))]
      : [answer(1, false, true, at(date, 10))];
    await saveSnapshot(entry);
    const review = await m.CoachReview.create({ entryId: entry._id, round: 1, coachId: coach._id, highlightedText, trapKey, intendedNotice, privateNote: '', createdAt: at(date, 9), updatedAt: at(date, 9) });
    await m.Question.create({
      entryId: entry._id, round: 1, reviewId: review._id, aiDraftText: question, generatedAt: at(date, 9),
      intentCheck: { guessedTrap: trapKey, aiNoticeGuess: `This question wants the learner to notice that ${intendedNotice}`, trapMatched: true, givesAnswer: false, comfortOnly: false, coachSaysNoticeMatches: true, attempts: r1Log.length },
      finalText: question, coachApproved: true, sentAt: at(date, 10), checkLog: r1Log,
    });
    await m.Rewrite.create({ entryId: entry._id, round: 1, text: rewriteText, createdAt: at(date, 12) });
    if (round2) {
      // A second round: the coach asked one more question about the learner's new version.
      const r2 = await m.CoachReview.create({ entryId: entry._id, round: 2, coachId: coach._id, highlightedText: round2.highlight, trapKey: round2.trap, intendedNotice: round2.notice, privateNote: '', createdAt: at(date, 13), updatedAt: at(date, 13) });
      await m.Question.create({
        entryId: entry._id, round: 2, reviewId: r2._id, aiDraftText: round2.question, generatedAt: at(date, 13),
        intentCheck: { guessedTrap: round2.trap, aiNoticeGuess: `This question wants the learner to notice that ${round2.notice}`, trapMatched: true, givesAnswer: false, comfortOnly: false, coachSaysNoticeMatches: true, attempts: 1 },
        finalText: round2.question, coachApproved: true, sentAt: at(date, 13), checkLog: [answer(1, false, true, at(date, 13))],
      });
      await m.Rewrite.create({ entryId: entry._id, round: 2, text: round2.rewrite, createdAt: at(date, 14) });
    }
    await m.Score.create(scoreDoc(entry._id, 'first', first, at(date, 15), null));
    await m.Score.create(scoreDoc(entry._id, 'rewrite', rewriteAi, at(date, 15), correction));
  }

  // One new entry for the live demo, waiting for the coach.
  const live = await m.Entry.create({
    learnerId: learner._id, coachId: coach._id, scenarioType: 'relationship', status: 'waiting',
    thoughtText: 'My friend did not reply to my message all day. She must be angry with me.',
    reasonsText: 'She usually replies within an hour. Last week I cancelled our plans.',
    createdAt: new Date(Date.now() - 2 * 3600 * 1000),
  });
  await saveSnapshot(live);

  const ep = await m.Episode.findOne({ userId: learner._id }).lean();
  console.log(`Sample data for B-104 (today ${TODAY}):`);
  console.log(`  check-ins: ${await m.CheckIn.countDocuments({ userId: learner._id })} (today left for a live check-in)`);
  console.log(`  episode:   ${ep ? `${ep.startDate} → ${ep.endDate}, ${ep.days} days, ${ep.status}, reason ${ep.userReason}` : 'none'}`);
  console.log(`  entries:   ${ENTRIES.length} coached (first-draft totals ${ENTRIES.map((e) => e[9].namedTrap + e[9].bothSides + e[9].balanced).join(' → ')}; rounds ${ENTRIES.map((e) => (e[12] ? 2 : 1)).join(' → ')}), 1 waiting`);
  const links = await m.Relationship.find({ userId: learner._id }).lean();
  console.log(`  links:     ${links.length ? links.map((l) => `${l.pair} (r = ${l.strength}, ${l.confidence}, ${l.daysOfData} days)`).join('; ') : 'none found'}`);
}

main()
  .catch((err) => {
    console.error('Sample data failed:', err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
