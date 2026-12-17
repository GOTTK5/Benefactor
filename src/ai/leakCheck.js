// App-side guard on top of the intent check, for two core rules (SPEC section 4, prompt 1 rules 2-3):
// - never tell the learner the trap name;
// - A's raw words never reach B.
// Returns plain-language warnings for the coach. It never blocks; the coach decides.

const SHINGLE = 5; // this many words in a row copied from the coach = a warning

function words(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/iz/g, 'is') // catastrophizing = catastrophising
    .replace(/[^a-z0-9' ]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

function shingles(list, size = SHINGLE) {
  const out = new Set();
  for (let i = 0; i + size <= list.length; i++) out.add(list.slice(i, i + size).join(' '));
  return out;
}

const contains = (haystack, needle) => needle && ` ${words(haystack).join(' ')} `.includes(` ${words(needle).join(' ')} `);

function leakWarnings({ questionText, review, entry, traps }) {
  const warnings = [];

  const named = traps.filter(
    (t) => t.key !== 'other' && [t.formalName, t.plainLabel, t.key.replace(/_/g, ' ')].some((n) => contains(questionText, n))
  );
  if (named.length) warnings.push(`It names the trap (${named.map((t) => t.plainLabel).join(', ')}). Let them notice it themselves: write a new one.`);

  // The learner's own words are fine to repeat. A run is excused when its first or last
  // 4 words are the learner's (e.g. the coach quoted "I always fail" and added one word).
  const learnerRuns = shingles(words(`${entry.thoughtText} ${entry.reasonsText}`), SHINGLE - 1);
  const isLearners = (run) => {
    const w = run.split(' ');
    return learnerRuns.has(w.slice(0, -1).join(' ')) || learnerRuns.has(w.slice(1).join(' '));
  };
  const questionRuns = shingles(words(questionText));
  const copied = (text) => [...shingles(words(text))].some((s) => questionRuns.has(s) && !isLearners(s));
  if (copied(review.intendedNotice)) warnings.push('It copies words from your private notice line. Ask the AI to change it, so your notes stay private.');
  if (copied(review.privateNote)) warnings.push('It copies words from your private note. Ask the AI to change it, so your notes stay private.');

  return warnings;
}

module.exports = { leakWarnings };
