// Safety check: runs on every learner entry (and, from Phase 5, every rewrite) before anything else.
// Today: keyword list only. Phase 4 adds the AI check (prompts/4_safety_check.md):
// crisis if EITHER flags, and an AI failure counts as crisis (fail safe).
const KEYWORDS = require('./keywords');

function normalise(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[‘’ʼ`]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, ' ');
}

function phraseToRegex(phrase) {
  const escaped = normalise(phrase)
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    .replace(/'/g, "'?") // "don't" also matches "dont"
    .replace(/ /g, '\\s+')
    .replace(/-/g, '[-\\s]?'); // "self-harm" also matches "self harm" / "selfharm"
  return new RegExp(`(^|[^a-z'])${escaped}(?![a-z])`);
}

const RULES = Object.entries(KEYWORDS).flatMap(([group, phrases]) =>
  phrases.map((phrase) => ({ group, phrase, re: phraseToRegex(phrase) }))
);

// Returns the keyword groups that matched. Never returns the learner's text.
function keywordCheck(...texts) {
  const text = normalise(texts.join('\n'));
  const groups = new Set(RULES.filter((r) => r.re.test(text)).map((r) => r.group));
  return { flagged: groups.size > 0, groups: [...groups] };
}

// The single entry point the routes use. Async so the AI check can be added without changing callers.
async function runSafetyCheck(...texts) {
  const keywords = keywordCheck(...texts);
  return {
    status: keywords.flagged ? 'crisis' : 'safe',
    keywordGroups: keywords.groups,
    aiChecked: false, // Phase 4
  };
}

module.exports = { runSafetyCheck, keywordCheck };
