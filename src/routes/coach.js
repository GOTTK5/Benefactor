const express = require('express');
const mongoose = require('mongoose');
const { Entry, User, Trap, CoachReview, Question, Rewrite, Score } = require('../models');
const ai = require('../ai/tasks');
const gemini = require('../ai/gemini');
const { leakWarnings } = require('../ai/leakCheck');
const { saveSnapshot } = require('../summary/coachSummary');
const { requireRole } = require('../middleware/auth');

const router = express.Router();
router.use(requireRole('coach'));

const clean = (v) => (typeof v === 'string' ? v.trim() : '');

// Finds an entry that belongs to this coach, or null. Bad ids count as not found.
async function findOwnEntry(req) {
  if (!mongoose.isValidObjectId(req.params.id)) return null;
  return Entry.findOne({ _id: req.params.id, coachId: req.user._id });
}

async function aliasMap(learnerIds) {
  const learners = await User.find({ _id: { $in: learnerIds } }, { alias: 1 }).lean();
  return new Map(learners.map((u) => [String(u._id), u.alias]));
}

// Queue: entries waiting for this coach, oldest first. Paused entries are listed
// as "Paused for safety" with no text at all (SPEC section 14).
router.get('/queue', async (req, res, next) => {
  try {
    const entries = await Entry.find(
      { coachId: req.user._id, status: { $in: ['waiting', 'safety_stop'] } },
      { learnerId: 1, scenarioType: 1, status: 1, createdAt: 1 } // never load the text here
    )
      .sort({ createdAt: 1 })
      .lean();
    const aliases = await aliasMap(entries.map((e) => e.learnerId));
    const reviewed = new Set(
      (await CoachReview.find({ entryId: { $in: entries.map((e) => e._id) } }, { entryId: 1 }).lean()).map((r) =>
        String(r.entryId)
      )
    );
    const drafted = new Set(
      (await Question.find({ entryId: { $in: entries.map((e) => e._id) } }, { entryId: 1 }).lean()).map((q) => String(q.entryId))
    );
    const item = (e) => ({
      id: e._id,
      learnerAlias: aliases.get(String(e.learnerId)) || 'Unknown',
      scenarioType: e.scenarioType,
      createdAt: e.createdAt,
      reviewed: reviewed.has(String(e._id)),
      questionDrafted: drafted.has(String(e._id)),
    });
    // Rewritten entries: scores to check (Phase 6).
    const toScore = await Entry.find({ coachId: req.user._id, status: 'rewritten' }, { learnerId: 1, scenarioType: 1, createdAt: 1 })
      .sort({ createdAt: 1 })
      .lean();
    const scoreAliases = await aliasMap(toScore.map((e) => e.learnerId));

    res.json({
      toScore: toScore.map((e) => ({
        id: e._id,
        learnerAlias: scoreAliases.get(String(e.learnerId)) || 'Unknown',
        scenarioType: e.scenarioType,
        createdAt: e.createdAt,
      })),
      waiting: entries.filter((e) => e.status === 'waiting').map(item),
      paused: entries
        .filter((e) => e.status === 'safety_stop')
        .map((e) => ({ id: e._id, learnerAlias: aliases.get(String(e.learnerId)) || 'Unknown', createdAt: e.createdAt })),
    });
  } catch (err) {
    next(err);
  }
});

// Trap list for the dropdown. A sees the formal name too.
router.get('/traps', async (req, res, next) => {
  try {
    const traps = await Trap.find({}, { _id: 0, key: 1, plainLabel: 1, formalName: 1, definition: 1 }).lean();
    // "other" always last.
    traps.sort((a, b) => (a.key === 'other') - (b.key === 'other'));
    res.json(traps);
  } catch (err) {
    next(err);
  }
});

// One entry for the Review screen: B's text + any saved review.
router.get('/entries/:id', async (req, res, next) => {
  try {
    const entry = await findOwnEntry(req);
    if (!entry) return res.status(404).json({ error: 'Entry not found' });
    const learner = await User.findById(entry.learnerId, { alias: 1 }).lean();
    const base = { id: entry._id, learnerAlias: learner ? learner.alias : 'Unknown', status: entry.status, createdAt: entry.createdAt };

    // Paused for safety: the coach is told, but never sees the content.
    if (entry.status === 'safety_stop') return res.json({ ...base, pausedForSafety: true });

    const review = await CoachReview.findOne({ entryId: entry._id }).lean();
    const summary = await saveSnapshot(entry);
    res.json({
      ...base,
      summary: { sections: summary.sections, generatedAt: summary.generatedAt },
      scenarioType: entry.scenarioType,
      thoughtText: entry.thoughtText,
      reasonsText: entry.reasonsText,
      hasQuestion: Boolean(await Question.exists({ entryId: entry._id })),
      review: review && {
        highlightedText: review.highlightedText,
        trapKey: review.trapKey,
        intendedNotice: review.intendedNotice,
        privateNote: review.privateNote,
        createdAt: review.createdAt,
      },
    });
  } catch (err) {
    next(err);
  }
});

// Save (or update) A's review: highlighted line, trap, notice line, private note.
router.put('/entries/:id/review', async (req, res, next) => {
  try {
    const entry = await findOwnEntry(req);
    if (!entry) return res.status(404).json({ error: 'Entry not found' });
    if (entry.status === 'safety_stop') return res.status(409).json({ error: 'This entry is paused for safety' });
    if (entry.status !== 'waiting') return res.status(409).json({ error: 'The question for this entry has already been sent' });

    const highlightedText = clean(req.body.highlightedText);
    const trapKey = clean(req.body.trapKey);
    const intendedNotice = clean(req.body.intendedNotice);
    const privateNote = clean(req.body.privateNote);
    const { LIMITS } = CoachReview;

    const errors = [];
    if (!highlightedText) errors.push('Highlight a line from the entry');
    else if (!entry.thoughtText.includes(highlightedText) && !entry.reasonsText.includes(highlightedText)) {
      errors.push('The highlighted text must come from the thought or the reasons');
    }
    if (!trapKey || !(await Trap.exists({ key: trapKey }))) errors.push('Choose a thinking trap');
    if (!intendedNotice) errors.push('Write what you want the learner to notice');
    if (intendedNotice.length > LIMITS.intendedNotice) errors.push(`Keep the notice line under ${LIMITS.intendedNotice} characters`);
    if (privateNote.length > LIMITS.privateNote) errors.push(`Keep the private note under ${LIMITS.privateNote} characters`);
    if (errors.length) return res.status(400).json({ error: errors.join('. ') });

    const review = await CoachReview.findOneAndUpdate(
      { entryId: entry._id },
      {
        $set: { highlightedText, trapKey, intendedNotice, privateNote, updatedAt: new Date() },
        $setOnInsert: { entryId: entry._id, coachId: req.user._id, createdAt: new Date() },
      },
      { upsert: true, returnDocument: 'after', runValidators: true }
    );
    res.json({ saved: true, reviewId: review._id });
  } catch (err) {
    next(err);
  }
});

// ---------- Phase 4: question + intent check + approve ----------

function aiError(res, err) {
  const msg = err instanceof ai.AIReplyError ? `${err.message}. Try again.` : gemini.describeError(err);
  console.warn(`[ai] ${err.message.slice(0, 200)}`);
  return res.status(502).json({ error: `The AI could not do this: ${msg}` });
}

// Loads everything the question routes need, or sends the right error and returns null.
async function loadForQuestion(req, res) {
  const entry = await findOwnEntry(req);
  if (!entry) return res.status(404).json({ error: 'Entry not found' }), null;
  if (entry.status === 'safety_stop') return res.status(409).json({ error: 'This entry is paused for safety' }), null;
  const review = await CoachReview.findOne({ entryId: entry._id });
  if (!review) return res.status(409).json({ error: 'Save your review first' }), null;
  const question = await Question.findOne({ entryId: entry._id });
  return { entry, review, question };
}

const currentText = (q) => q.finalText ?? q.aiDraftText;
const isStale = (q, review) => Boolean(review.updatedAt && q.generatedAt && review.updatedAt > q.generatedAt);

async function intentFields(entry, review, questionText) {
  const check = await ai.checkIntent({ thoughtText: entry.thoughtText, questionText });
  return { ...check, trapMatched: ai.trapMatched(review.trapKey, check.guessedTrap) };
}

// Generate (first time) or Regenerate. Runs Prompt 1, then Prompt 2 as a separate call.
router.post('/entries/:id/question', async (req, res, next) => {
  try {
    const loaded = await loadForQuestion(req, res);
    if (!loaded) return;
    const { entry, review, question } = loaded;
    if (entry.status !== 'waiting' || (question && question.sentAt)) {
      return res.status(409).json({ error: 'The question for this entry has already been sent' });
    }

    const [learner, trap] = await Promise.all([
      User.findById(entry.learnerId, { occupation: 1 }).lean(),
      Trap.findOne({ key: review.trapKey }).lean(),
    ]);
    if (!trap) return res.status(409).json({ error: 'The chosen trap no longer exists. Edit the review.' });

    let questions;
    let intent;
    try {
      questions = await ai.writeQuestions({
        thoughtText: entry.thoughtText,
        reasonsText: entry.reasonsText,
        scenarioType: entry.scenarioType,
        occupationCategory: learner?.occupation?.category || 'unknown',
        occupationDetail: learner?.occupation?.detail || 'none',
        highlightedText: review.highlightedText,
        trapPlainLabel: trap.plainLabel,
        trapDefinition: trap.definition,
        intendedNotice: review.intendedNotice,
        privateNote: review.privateNote || '',
      });
      intent = await intentFields(entry, review, questions.join('\n'));
    } catch (err) {
      return aiError(res, err);
    }

    const attempts = (question?.intentCheck?.attempts || 0) + 1;
    await Question.findOneAndUpdate(
      { entryId: entry._id },
      {
        $set: {
          reviewId: review._id,
          aiDraftText: questions.join('\n'),
          generatedAt: new Date(),
          finalText: null,
          editedByCoach: false,
          coachApproved: false,
          intentCheck: { ...intent, coachSaysNoticeMatches: null, attempts },
        },
      },
      { upsert: true, runValidators: true }
    );
    res.json({ ok: true, redirect: `/coach/approve/${entry._id}` });
  } catch (err) {
    next(err);
  }
});

// Everything the Approve screen shows.
router.get('/entries/:id/question', async (req, res, next) => {
  try {
    const loaded = await loadForQuestion(req, res);
    if (!loaded) return;
    const { entry, review, question } = loaded;
    if (!question) return res.status(404).json({ error: 'No question yet. Generate one from the Review screen.' });

    const traps = await Trap.find({}).lean();
    const coachTrap = traps.find((t) => t.key === review.trapKey);
    const guessed = traps.find((t) => t.key === question.intentCheck.guessedTrap);
    const ic = question.intentCheck;
    const text = currentText(question);
    const warnings = [];
    if (ic.trapMatched === false) warnings.push(`The check read this as a different trap ("${guessed ? guessed.plainLabel : ic.guessedTrap}"). If you still mean yours, edit the wording or write a new one.`);
    if (ic.givesAnswer) warnings.push('It may hand them the answer instead of asking. Edit it into an open question, or write a new one.');
    if (ic.comfortOnly) warnings.push('It may only reassure them, without asking them to think. Write a new one.');
    warnings.push(...leakWarnings({ questionText: text, review, entry, traps }));

    res.json({
      entryId: entry._id,
      thoughtText: entry.thoughtText,
      learnerAlias: (await User.findById(entry.learnerId, { alias: 1 }).lean())?.alias || 'Unknown',
      review: {
        trapKey: review.trapKey,
        trapLabel: coachTrap ? coachTrap.plainLabel : review.trapKey,
        intendedNotice: review.intendedNotice,
      },
      question: {
        text,
        aiDraftText: question.aiDraftText,
        editedByCoach: question.editedByCoach,
        attempts: ic.attempts,
        guessedTrap: ic.guessedTrap,
        guessedTrapLabel: guessed ? guessed.plainLabel : ic.guessedTrap,
        aiNoticeGuess: ic.aiNoticeGuess,
        trapMatched: ic.trapMatched,
        givesAnswer: ic.givesAnswer,
        comfortOnly: ic.comfortOnly,
        coachSaysNoticeMatches: ic.coachSaysNoticeMatches,
        stale: isStale(question, review),
        sentAt: question.sentAt,
      },
      warnings,
    });
  } catch (err) {
    next(err);
  }
});

// Edit: the coach changes the wording. The intent check runs again on the new text,
// and "Same meaning?" must be answered again.
router.put('/entries/:id/question', async (req, res, next) => {
  try {
    const loaded = await loadForQuestion(req, res);
    if (!loaded) return;
    const { entry, review, question } = loaded;
    if (!question) return res.status(404).json({ error: 'No question yet' });
    if (question.sentAt) return res.status(409).json({ error: 'This question has already been sent' });

    const text = clean(req.body.text)
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .join('\n');
    if (!text) return res.status(400).json({ error: 'The question cannot be empty' });
    if (text.length > Question.TEXT_MAX) return res.status(400).json({ error: `Keep the question under ${Question.TEXT_MAX} characters` });

    let intent;
    try {
      intent = await intentFields(entry, review, text);
    } catch (err) {
      return aiError(res, err);
    }
    question.finalText = text === question.aiDraftText ? null : text;
    question.editedByCoach = text !== question.aiDraftText;
    question.intentCheck = { ...intent, coachSaysNoticeMatches: null, attempts: question.intentCheck.attempts };
    await question.save();
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// "Same meaning?" yes/no → coachSaysNoticeMatches.
router.put('/entries/:id/question/notice-match', async (req, res, next) => {
  try {
    const loaded = await loadForQuestion(req, res);
    if (!loaded) return;
    const { question } = loaded;
    if (!question) return res.status(404).json({ error: 'No question yet' });
    if (question.sentAt) return res.status(409).json({ error: 'This question has already been sent' });
    if (typeof req.body.matches !== 'boolean') return res.status(400).json({ error: 'Answer yes or no' });
    question.intentCheck.coachSaysNoticeMatches = req.body.matches;
    await question.save();
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// Approve and send. Warnings don't block (the coach decides), but the coach must have answered
// "Same meaning?", and the question must match the current review.
router.post('/entries/:id/question/approve', async (req, res, next) => {
  try {
    const loaded = await loadForQuestion(req, res);
    if (!loaded) return;
    const { entry, review, question } = loaded;
    if (!question) return res.status(404).json({ error: 'No question yet' });
    if (question.sentAt) return res.status(409).json({ error: 'This question has already been sent' });
    if (isStale(question, review)) return res.status(409).json({ error: 'You changed the review after this question was made. Regenerate it first.' });
    if (question.intentCheck.coachSaysNoticeMatches == null) return res.status(400).json({ error: 'Answer "Same meaning?" first' });

    // Only one approve can win, and only while the entry is still waiting.
    const moved = await Entry.updateOne({ _id: entry._id, status: 'waiting' }, { $set: { status: 'question_sent' } });
    if (moved.modifiedCount !== 1) return res.status(409).json({ error: 'This entry is no longer waiting' });

    question.finalText = currentText(question);
    question.coachApproved = true;
    question.sentAt = new Date();
    await question.save();
    res.json({ ok: true, redirect: '/coach' });
  } catch (err) {
    next(err);
  }
});

// ---------- Phase 6: scoring + score check ----------

// The text the scorer reads for each draft. The first draft is the thought and the reasons,
// written alone before coaching; the rewrite is what B wrote after the question.
function draftText(entry, rewrite, draftType) {
  return draftType === 'first' ? `Thought: ${entry.thoughtText}\nReasons: ${entry.reasonsText}` : rewrite.text;
}

async function loadForScoring(req, res) {
  const entry = await findOwnEntry(req);
  if (!entry) return res.status(404).json({ error: 'Entry not found' }), null;
  if (entry.status === 'safety_stop') return res.status(409).json({ error: 'This entry is paused for safety' }), null;
  if (!['rewritten', 'scored'].includes(entry.status)) return res.status(409).json({ error: 'The learner has not rewritten this thought yet' }), null;
  const rewrite = await Rewrite.findOne({ entryId: entry._id });
  if (!rewrite) return res.status(409).json({ error: 'No rewrite found for this entry' }), null;
  return { entry, rewrite };
}

const scoreView = (s) =>
  !s ? null : {
    ai: { namedTrap: s.namedTrap, bothSides: s.bothSides, balanced: s.balanced, total: s.total },
    reasons: s.reasons,
    corrected: s.correctedTotal == null ? null : { ...s.corrected, total: s.correctedTotal },
    finalTotal: Score.finalTotal(s),
    coachConfirmed: s.coachConfirmed,
    confirmedAt: s.confirmedAt,
  };

// Runs the AI scorer (Prompt 3) on any draft that has no score yet: once for the first draft,
// once for the rewrite. A confirmed score is never re-scored.
router.post('/entries/:id/scores', async (req, res, next) => {
  try {
    const loaded = await loadForScoring(req, res);
    if (!loaded) return;
    const { entry, rewrite } = loaded;
    const existing = await Score.find({ entryId: entry._id }).lean();
    const missing = ['first', 'rewrite'].filter((d) => !existing.some((s) => s.draftType === d));
    for (const draftType of missing) {
      let result;
      try {
        result = await ai.scoreDraft({ draftType, draftText: draftText(entry, rewrite, draftType) });
      } catch (err) {
        return aiError(res, err);
      }
      await Score.updateOne(
        { entryId: entry._id, draftType },
        { $setOnInsert: { entryId: entry._id, draftType, ...result, scoredBy: 'ai', scoredAt: new Date() } },
        { upsert: true, runValidators: true }
      );
    }
    res.json({ ok: true, scored: missing });
  } catch (err) {
    next(err);
  }
});

// Everything the Score check screen shows.
router.get('/entries/:id/scores', async (req, res, next) => {
  try {
    const loaded = await loadForScoring(req, res);
    if (!loaded) return;
    const { entry, rewrite } = loaded;
    const [learner, review, question, scores, traps] = await Promise.all([
      User.findById(entry.learnerId, { alias: 1 }).lean(),
      CoachReview.findOne({ entryId: entry._id }).lean(),
      Question.findOne({ entryId: entry._id }, { finalText: 1 }).lean(),
      Score.find({ entryId: entry._id }).lean(),
      Trap.find({}).lean(),
    ]);
    const trap = review && traps.find((t) => t.key === review.trapKey);
    res.json({
      entryId: entry._id,
      learnerAlias: learner ? learner.alias : 'Unknown',
      status: entry.status,
      scenarioType: entry.scenarioType,
      first: { thoughtText: entry.thoughtText, reasonsText: entry.reasonsText, score: scoreView(scores.find((s) => s.draftType === 'first')) },
      rewrite: { text: rewrite.text, score: scoreView(scores.find((s) => s.draftType === 'rewrite')) },
      question: question ? question.finalText : null,
      review: review && { trapLabel: trap ? trap.plainLabel : review.trapKey, intendedNotice: review.intendedNotice },
    });
  } catch (err) {
    next(err);
  }
});

// The coach confirms or corrects both scores in one go. Body: { first: {namedTrap, bothSides, balanced},
// rewrite: {...} } with the coach's final 0/1 for each check. Changes from the AI are stored as a correction.
router.put('/entries/:id/scores', async (req, res, next) => {
  try {
    const loaded = await loadForScoring(req, res);
    if (!loaded) return;
    const { entry } = loaded;
    const scores = await Score.find({ entryId: entry._id });
    if (scores.length !== 2) return res.status(409).json({ error: 'Both drafts need an AI score first' });

    const marks = {};
    for (const draftType of ['first', 'rewrite']) {
      const given = req.body[draftType] || {};
      marks[draftType] = {};
      for (const check of Score.CHECKS) {
        if (given[check] !== 0 && given[check] !== 1) return res.status(400).json({ error: `Give 0 or 1 for every check (${draftType}: ${check})` });
        marks[draftType][check] = given[check];
      }
    }

    for (const s of scores) {
      const m = marks[s.draftType];
      const changed = Score.CHECKS.some((c) => m[c] !== s[c]);
      s.corrected = changed ? m : { namedTrap: null, bothSides: null, balanced: null };
      s.correctedTotal = changed ? m.namedTrap + m.bothSides + m.balanced : null;
      s.coachConfirmed = true;
      s.confirmedAt = new Date();
      await s.save();
    }
    await Entry.updateOne({ _id: entry._id, status: 'rewritten' }, { $set: { status: 'scored' } });
    res.json({ ok: true, redirect: '/coach' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
