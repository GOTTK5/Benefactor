// "Did the coach's meaning get through?" in numbers, from the coach's own answers on the
// Check-the-question screen. Each answer is logged with whether the AI meaning check had
// warned about that version, so we can count both how often meaning survived and how far the
// coach and the AI check agree. Pure, so it's easy to test.

// questions: [{ sentAt, intentCheck: { attempts }, checkLog: [{ attempt, aiWarned, coachSays }] }]
function meaningStats(questions) {
  const sent = questions.filter((q) => q.sentAt);
  const log = questions.flatMap((q) => q.checkLog || []);
  const firstTime = sent.filter((q) => {
    const first = (q.checkLog || []).find((c) => c.attempt === 1);
    return first ? first.coachSays === true : (q.intentCheck?.attempts || 1) === 1;
  }).length;
  const versions = sent.map((q) => q.intentCheck?.attempts || 1);
  return {
    sent: sent.length,
    firstTime, // sent questions whose first version already kept the coach's meaning
    avgVersions: versions.length ? Math.round((versions.reduce((a, b) => a + b, 0) / versions.length) * 10) / 10 : null,
    answers: log.length, // every "Do the two boxes say the same thing?" answer
    rejected: log.filter((c) => c.coachSays === false).length, // versions the coach said lost their meaning
    agreed: log.filter((c) => c.coachSays === !c.aiWarned).length, // coach and AI check gave the same verdict
    overruled: log.filter((c) => c.coachSays === true && c.aiWarned).length, // AI warned, coach said it was fine
    aiMissed: log.filter((c) => c.coachSays === false && !c.aiWarned).length, // AI saw no problem, coach did
  };
}

// The log keeps one answer per version (the latest one, if the coach changed their mind).
function withAnswer(checkLog, entry) {
  return [...(checkLog || []).filter((c) => c.attempt !== entry.attempt), entry].sort((a, b) => a.attempt - b.attempt);
}

module.exports = { meaningStats, withAnswer };
