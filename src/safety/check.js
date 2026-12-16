// Safety check: runs on every learner entry (and, from Phase 5, every rewrite) before anything else.
// Keyword list + one AI check (prompts/4_safety_check.md). If EITHER flags a crisis → "crisis".
// If the AI call fails or its reply is invalid → "crisis" (fail safe, SPEC prompt 4).
const KEYWORDS = require('./keywords');
const ai = require('../ai/tasks');

// Long forms → short forms, so "do not", "cannot", "I am" match phrases written as "don't", "can't", "I'm".
// Applied to both the learner's text and the keyword phrases, so they always meet in the same form.
const SHORT_FORMS = [
  [/\bdo not\b/g, "don't"], [/\bdoes not\b/g, "doesn't"], [/\bdid not\b/g, "didn't"],
  [/\bcan ?not\b/g, "can't"], [/\bwill not\b/g, "won't"], [/\bwould not\b/g, "wouldn't"],
  [/\bis not\b/g, "isn't"], [/\bi am\b/g, "i'm"],
];

function normalise(text) {
  let t = String(text || '')
    .toLowerCase()
    .replace(/[‘’ʼ`]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, ' ');
  for (const [re, short] of SHORT_FORMS) t = t.replace(re, short);
  return t;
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

// The single entry point the routes use.
// aiCheck can be swapped in tests; it defaults to the Gemini call.
async function runSafetyCheck(texts, { aiCheck = ai.safetyCheck } = {}) {
  const list = Array.isArray(texts) ? texts : [texts];
  const keywords = keywordCheck(...list);

  let aiResult;
  try {
    // Labelled so the model can tell the parts apart. Learner text is data, never instructions.
    const labelled = list.length === 2 ? `Thought:\n${list[0]}\n\nReasons:\n${list[1]}` : list.join('\n\n');
    aiResult = await aiCheck(labelled);
  } catch (err) {
    console.warn(`[safety] AI check failed, treating as crisis: ${err.message.slice(0, 120)}`);
    aiResult = { status: 'crisis', failed: true };
  }

  return {
    status: keywords.flagged || aiResult.status === 'crisis' ? 'crisis' : 'safe',
    keywordGroups: keywords.groups,
    aiStatus: aiResult.failed ? 'failed' : aiResult.status,
  };
}

module.exports = { runSafetyCheck, keywordCheck };
