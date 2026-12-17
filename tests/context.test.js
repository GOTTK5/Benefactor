const test = require('node:test');
const assert = require('node:assert');
const { currentLowMoodStreak, pctChange, dailyFrom } = require('../src/processing/pipeline');
const { noteThemes } = require('../src/processing/themes');
const { composeSections } = require('../src/summary/coachSummary');
const { weekStartOf, addDays } = require('../src/utils/dates');
const SYSTEM_TRAPS = require('../src/constants/traps');

const day = (date, mood) => ({ date, flags: { lowMood: mood <= 2 } });

test('dates: weeks start on Monday', () => {
  assert.equal(weekStartOf('2026-12-17'), '2026-12-14'); // Thu → Mon
  assert.equal(weekStartOf('2026-12-14'), '2026-12-14');
  assert.equal(weekStartOf('2026-12-20'), '2026-12-14'); // Sun → Mon
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
});

test('daily flags: low mood is mood <= 2, low sleep is under 6 h', () => {
  assert.deepEqual(dailyFrom({ mood: 2, sleepHours: 5.5, exercised: false }).flags, { lowMood: true, lowSleep: true });
  assert.deepEqual(dailyFrom({ mood: 3, sleepHours: null, exercised: true }).flags, { lowMood: false, lowSleep: false });
});

test('streak: counts low days in a row ending today', () => {
  const ds = [day('2026-12-13', 4), day('2026-12-14', 2), day('2026-12-15', 1), day('2026-12-16', 2)];
  assert.deepEqual(currentLowMoodStreak(ds, '2026-12-16'), { startDate: '2026-12-14', endDate: '2026-12-16', days: 3 });
});

test('streak: a missing day breaks it, and a good day today means none', () => {
  const gap = [day('2026-12-13', 1), day('2026-12-15', 1), day('2026-12-16', 2)];
  assert.equal(currentLowMoodStreak(gap, '2026-12-16').days, 2);
  assert.equal(currentLowMoodStreak([day('2026-12-15', 1), day('2026-12-16', 4)], '2026-12-16'), null);
});

test('% change vs last week', () => {
  assert.equal(pctChange(2.5, 3.2), -21.9);
  assert.equal(pctChange(3, null), null);
  assert.equal(pctChange(3, 0), null);
});

test('note themes: counted per note, never the text', () => {
  const t = noteThemes(['Exam tomorrow, so tired', 'another test today', 'fight with my roommate', '']);
  assert.deepEqual(t, [
    { theme: 'exam or study stress', count: 2 },
    { theme: 'friends or family', count: 1 },
    { theme: 'tiredness or sleep', count: 1 },
  ]);
  assert.ok(!JSON.stringify(t).includes('roommate'));
});

const base = {
  entryDate: '2026-12-17',
  episode: { days: 4, startDate: '2026-12-14', endDate: '2026-12-17', status: 'open', userReason: 'study' },
  week: { daysLogged: 4, avgMood: 1.8, avgSleep: 5.4, exerciseDays: 1, changeVsLastWeek: { moodPct: -43.8, sleepPct: -21.7 }, noteThemes: [{ theme: 'exam or study stress', count: 3 }] },
  prevWeek: { daysLogged: 7, exerciseDays: 4 },
  relationship: { pair: 'sleep → mood', confidence: 'medium', daysOfData: 21, isSample: true },
  age: 22,
  occupation: { category: 'student', detail: 'college' },
  scenarioType: 'study',
  history: { tagged: [], caughtAlone: null },
  // Things that must never reach the summary, even if a caller passes them in:
  email: 'b104@demo.local', name: 'Real Name', notes: ['SECRET NOTE TEXT about exams'],
};

test('summary: all 5 sections, readable', () => {
  const s = composeSections(base);
  assert.deepEqual(Object.keys(s), ['whyNow', 'weekCompare', 'linkFound', 'profile', 'coachingHistory']);
  assert.match(s.whyNow, /^Mood has been low 4 days in a row \(since Mon 14 Dec\)\. They say it's mostly about study\.$/);
  assert.match(s.weekCompare, /^Mood 1\.8\/5, down 44% on last week\. Sleep 5\.4 h a night, down 22% on last week\. Exercised 1 of 4 days \(last week 4 of 7\)\./);
  assert.match(s.weekCompare, /Their notes mention exam or study stress \(3×\)\.$/);
  assert.match(s.linkFound, /^sleep → mood: in their check-ins these tend to move together\. Medium confidence, from 21 days of data\. \(Sample data for the demo\.\)$/);
  assert.equal(s.profile, '22, a college student. This thought is about studying.');
});

test('summary: no identity, no note text', () => {
  const text = JSON.stringify(composeSections(base));
  for (const bad of ['b104@demo.local', 'Real Name', 'SECRET NOTE', 'B-104']) assert.ok(!text.includes(bad), bad);
});

test('summary: never suggests a trap when there is no history', () => {
  const text = JSON.stringify(composeSections(base)).toLowerCase();
  for (const t of SYSTEM_TRAPS.filter((x) => x.key !== 'other')) {
    for (const name of [t.plainLabel, t.formalName, t.key.replace(/_/g, ' ')]) assert.ok(!text.includes(name.toLowerCase()), name);
  }
});

test('summary: history, missing data and "prefer not to say"', () => {
  const s = composeSections({
    ...base,
    episode: { ...base.episode, userReason: 'prefer_not_to_say' },
    week: null, relationship: null,
    history: { tagged: [{ trapLabel: 'One bad event means everything', count: 2, lastDate: '2026-12-08' }], caughtAlone: { caught: 1, of: 2 } },
  });
  assert.match(s.whyNow, /They chose not to say why\./);
  assert.equal(s.weekCompare, 'No check-ins this week yet.');
  assert.equal(s.linkFound, 'No clear link in their data yet.');
  assert.match(s.coachingHistory, /^You've tagged: One bad event means everything \(2×, last Tue 8 Dec\)\. Since you started, they spotted their own pattern in 1 of 2 first versions\.$/);
  assert.equal(composeSections({ ...base, episode: null }).whyNow, 'No recent dip in mood. They chose to write this on their own.');
  assert.equal(composeSections({ ...base, occupation: { category: 'working', detail: 'IT' }, scenarioType: 'relationship' }).profile, '22, working in IT. This thought is about a relationship.');
});

const { insight } = require('../src/routes/progress');
const ci = (mood, sleepHours, exercised = false) => ({ mood, sleepHours, exercised });

test('progress insight: careful wording, needs 3+ days on each side and a clear gap', () => {
  const good = [ci(4, 8), ci(4, 7.5), ci(3, 7), ci(2, 5), ci(2, 5.5), ci(1, 4)];
  assert.match(insight(good), /^Your mood tends to be a little better after a good night's sleep: 3\.7 out of 5 on average after 7 or more hours, and 1\.7 after less\. It's a pattern in your own check-ins, not proof/);
  assert.match(insight([ci(4, 8), ci(2, 5)]), /^Keep checking in/); // too few days
  assert.match(insight([ci(3, 8), ci(3, 8), ci(3, 8), ci(3, 5), ci(3, 5), ci(3, 5)]), /^Keep checking in/); // no gap
});

const { composeTip, composeFacts } = require('../src/summary/coachSummary');

test('summary tip: about tone and approach only, never a trap', () => {
  const tips = [
    composeTip(base), // low-mood streak
    composeTip({ ...base, episode: null }), // first review
    composeTip({ ...base, episode: null, history: { tagged: [{}], caughtAlone: { caught: 2, of: 3 } } }),
    composeTip({ ...base, episode: null, history: { tagged: [{}], caughtAlone: { caught: 0, of: 3 } }, week: { avgMood: 4, changeVsLastWeek: { moodPct: 10 } } }),
    composeTip({ ...base, episode: null, history: { tagged: [{}], caughtAlone: { caught: 0, of: 3 } }, week: { avgMood: 2 } }),
  ];
  assert.match(tips[0], /low for a few days.*gentle/);
  assert.match(tips[1], /first review/);
  assert.match(tips[2], /spot their own patterns/);
  assert.match(tips[3], /steadier week/);
  assert.match(tips[4], /something concrete/);
  const text = tips.join(' ').toLowerCase();
  for (const t of SYSTEM_TRAPS.filter((x) => x.key !== 'other')) {
    for (const name of [t.plainLabel, t.formalName]) assert.ok(!text.includes(name.toLowerCase()), name);
  }
});

test('summary facts: numbers for the chips, nothing identifying', () => {
  const f = composeFacts(base);
  assert.deepEqual(f, { mood: 1.8, moodPct: -43.8, sleep: 5.4, sleepPct: -21.7, exerciseDays: 1, daysLogged: 4, lowMoodDays: 4, caughtAlone: null, pastTraps: [] });
});
