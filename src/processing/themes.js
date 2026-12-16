// Note themes for the weekly summary: notes are matched against a fixed keyword list and only
// counted ("exam stress mentioned 3 times"). The note text itself never leaves the learner's data.
const THEMES = {
  'exam or study stress': ['exam', 'exams', 'test', 'tests', 'study', 'studying', 'assignment', 'assignments', 'marks', 'grade', 'grades', 'revision', 'syllabus', 'viva', 'semester'],
  'work pressure': ['work', 'boss', 'manager', 'deadline', 'deadlines', 'office', 'meeting', 'meetings', 'project', 'shift', 'overtime', 'client'],
  'tiredness or sleep': ['tired', 'exhausted', 'sleep', 'slept', 'sleepy', 'insomnia', 'awake', 'fatigue'],
  'friends or family': ['friend', 'friends', 'family', 'parents', 'mom', 'mum', 'dad', 'brother', 'sister', 'partner', 'boyfriend', 'girlfriend', 'fight', 'argument', 'roommate'],
  money: ['money', 'rent', 'salary', 'fees', 'bills', 'loan', 'debt', 'expenses', 'broke'],
  health: ['sick', 'ill', 'headache', 'fever', 'pain', 'doctor', 'cold'],
  loneliness: ['alone', 'lonely', 'isolated'],
  'job search': ['interview', 'interviews', 'application', 'applications', 'rejected', 'rejection', 'resume', 'cv', 'offer'],
};

function noteThemes(notes) {
  const counts = {};
  for (const note of notes) {
    const words = new Set(String(note || '').toLowerCase().match(/[a-z]+/g) || []);
    for (const [theme, keys] of Object.entries(THEMES)) {
      if (keys.some((k) => words.has(k))) counts[theme] = (counts[theme] || 0) + 1;
    }
  }
  return Object.entries(counts)
    .map(([theme, count]) => ({ theme, count }))
    .sort((a, b) => b.count - a.count || a.theme.localeCompare(b.theme));
}

module.exports = { noteThemes, THEMES };
