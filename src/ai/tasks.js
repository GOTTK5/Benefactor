// The AI calls this app makes. Each one uses a hand-written prompt from /prompts and checks
// the reply's shape before anything is saved or shown. A bad reply is an error, never a guess.
const gemini = require('./gemini');
const prompts = require('./prompts');

// The trap keys the intent check may answer with: the app's one trap list. The prompt
// (prompts/2_intent_check.md) lists the same keys; tests/ai.test.js fails if the two drift apart.
const INTENT_TRAP_KEYS = require('../constants/traps').map((t) => t.key);

class AIReplyError extends Error {}

function parseJSON(text) {
  const cleaned = String(text).trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try {
    return JSON.parse(cleaned);
  } catch {
    throw new AIReplyError('The AI reply was not valid JSON');
  }
}

async function ask(promptKey, values, { temperature } = {}) {
  const { systemPrompt, message } = prompts.build(promptKey, values);
  return parseJSON(await gemini.generate({ systemPrompt, message, temperature, json: true }));
}

// Prompt 1. → ["question", ...] (1 or 2 questions)
async function writeQuestions(values) {
  const out = await ask('questionWriter', values, { temperature: 0.7 });
  const qs = Array.isArray(out && out.questions) ? out.questions.map((q) => (typeof q === 'string' ? q.replace(/\s*\n\s*/g, ' ').trim() : '')).filter(Boolean) : [];
  if (qs.length < 1) throw new AIReplyError('The AI did not return a question');
  // The prompt asks for 1 or 2. If the model writes more, keep the first 2 rather than fail.
  return qs.slice(0, 2);
}

// Prompt 2. Sees only the learner's thought and the question, never the coach's trap, notice or note.
async function checkIntent({ thoughtText, questionText }) {
  const out = await ask('intentCheck', { thoughtText, questionText }, { temperature: 0 });
  if (!out || typeof out.aiNoticeGuess !== 'string' || !out.aiNoticeGuess.trim()) {
    throw new AIReplyError('The intent check reply had no notice line');
  }
  // Models sometimes write the flags as "true"/"false" strings; accept those, nothing else.
  const flag = (v) => (typeof v === 'boolean' ? v : v === 'true' ? true : v === 'false' ? false : null);
  const givesAnswer = flag(out.gives_answer);
  const comfortOnly = flag(out.comfort_only);
  if (givesAnswer === null || comfortOnly === null) throw new AIReplyError('The intent check reply had no flags');
  const guessedTrap = INTENT_TRAP_KEYS.includes(out.guessedTrap) ? out.guessedTrap : 'other';
  return {
    guessedTrap,
    aiNoticeGuess: out.aiNoticeGuess.trim(),
    givesAnswer,
    comfortOnly,
  };
}

// Prompt 3. draftType "first" | "rewrite". → { namedTrap, bothSides, balanced, total, reasons }
// The total is worked out here from the 3 checks, not taken from the model.
async function scoreDraft({ draftType, draftText }) {
  const out = await ask('scorer', { draftType, draftText }, { temperature: 0 });
  const bit = (v) => (v === 0 || v === 1 ? v : v === true || v === '1' ? 1 : v === false || v === '0' ? 0 : null);
  const marks = {};
  const reasons = {};
  for (const key of ['namedTrap', 'bothSides', 'balanced']) {
    marks[key] = bit(out && out[key]);
    if (marks[key] === null) throw new AIReplyError(`The score reply had no 0/1 value for ${key}`);
    const reason = out[`${key}Reason`];
    reasons[key] = typeof reason === 'string' ? reason.trim() : '';
  }
  return { ...marks, total: marks.namedTrap + marks.bothSides + marks.balanced, reasons };
}

// Prompt 4. → { status: "safe" | "crisis", reason }
async function safetyCheck(text) {
  const out = await ask('safetyCheck', { text }, { temperature: 0 });
  if (!out || !['safe', 'crisis'].includes(out.status)) throw new AIReplyError('The safety reply had no valid status');
  return { status: out.status, reason: typeof out.reason === 'string' ? out.reason : '' };
}

// trapMatched is skipped (null) when the coach picked "other", or a trap the intent check can't name.
function trapMatched(coachTrapKey, guessedTrap) {
  if (coachTrapKey === 'other' || !INTENT_TRAP_KEYS.includes(coachTrapKey)) return null;
  return guessedTrap === coachTrapKey;
}

module.exports = { writeQuestions, checkIntent, scoreDraft, safetyCheck, trapMatched, parseJSON, AIReplyError, INTENT_TRAP_KEYS };
