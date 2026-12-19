const express = require('express');
const mongoose = require('mongoose');
const { Entry, User, Trap, CoachReview, Question, Rewrite, Score } = require('../models');
const ai = require('../ai/tasks');
const gemini = require('../ai/gemini');
const { leakWarnings } = require('../ai/leakCheck');
const { withAnswer } = require('../coaching/meaning');
const { saveSnapshot } = require('../summary/coachSummary');
const { requireRole } = require('../middleware/auth');
const rounds = require('../coaching/rounds');
const TOOLS = require('../constants/tools');
const REWORD = require('../constants/rewordRequests');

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

// Everything that happened in the finished rounds of an entry, oldest first.
async function roundHistory(entry, traps) {
  const [reviews, questions, rewrites] = await Promise.all([
    CoachReview.find({ entryId: entry._id }).lean(),
    Question.find({ entryId: entry._id, sentAt: { $ne: null } }).lean(),
    Rewrite.find({ entryId: entry._id }).lean(),
  ]);
  return questions
    .sort((a, b) => a.round - b.round)
    .map((q) => {
      const r = reviews.find((x) => x.round === q.round);
      const t = r && traps.find((x) => x.key === r.trapKey);
      return {
        round: q.round,
        highlightedText: r ? r.highlightedText : null,
        trapLabel: t ? t.plainLabel : r ? r.trapKey : null,
        intendedNotice: r ? r.intendedNotice : null,
        question: q.finalText,
        rewrite: rewrites.find((x) => x.round === q.round)?.text || null,
      };
    });
}

// Queue: what needs this coach, oldest first. Paused entries are listed as "Paused for safety"
// with no text at all (SPEC section 14).
router.get('/queue', async (req, res, next) => {
  try {
    const entries = await Entry.find(
      { coachId: req.user._id, status: { $in: ['waiting', 'rewritten', 'safety_stop'] } },
      { learnerId: 1, scenarioType: 1, status: 1, createdAt: 1, round: 1 } // never load the text here
    )
      .sort({ createdAt: 1 })
      .lean();
    const ids = entries.map((e) => e._id);
    const aliases = await aliasMap(entries.map((e) => e.learnerId));
    const [reviews, drafts] = await Promise.all([
      CoachReview.find({ entryId: { $in: ids } }, { entryId: 1, round: 1 }).lean(),
      Question.find({ entryId: { $in: ids }, sentAt: null }, { entryId: 1, round: 1 }).lean(),
    ]);
    const has = (list, e, round) => list.some((x) => String(x.entryId) === String(e._id) && (x.round || 1) === round);
    const base = (e) => ({ id: e._id, learnerAlias: aliases.get(String(e.learnerId)) || 'Unknown', scenarioType: e.scenarioType, createdAt: e.createdAt });

    res.json({
      waiting: entries.filter((e) => e.status === 'waiting').map((e) => ({
        ...base(e), reviewed: has(reviews, e, 1), questionDrafted: has(drafts, e, 1),
      })),
      // Rewritten: the coach decides to ask one more question or to finish and score.
      rewritten: entries.filter((e) => e.status === 'rewritten').map((e) => {
        const round = e.round || 1;
        return {
          ...base(e), round, maxRounds: rounds.MAX_ROUNDS, canAskMore: round < rounds.MAX_ROUNDS,
          followUpDrafted: has(drafts, e, round + 1), followUpReviewed: has(reviews, e, round + 1),
        };
      }),
      paused: entries.filter((e) => e.status === 'safety_stop').map((e) => ({ id: e._id, learnerAlias: aliases.get(String(e.learnerId)) || 'Unknown', createdAt: e.createdAt })),
    });
  } catch (err) {
    next(err);
  }
});

// Trap list for the dropdown. A sees the formal name too.
router.get('/traps', async (req, res, next) => {
  try {
    const traps = await Trap.find({}, { _id: 0, key: 1, plainLabel: 1, formalName: 1, definition: 1 }).lean();
    traps.sort((a, b) => (a.key === 'other') - (b.key === 'other')); // "other" always last
    res.json(traps);
  } catch (err) {
    next(err);
  }
});

// Thinking tools the coach can attach to a question.
router.get('/tools', (req, res) => res.json(TOOLS));

// One entry for the Review and "What next?" screens: B's text, earlier rounds, and the review for the
// round being prepared (if any).
router.get('/entries/:id', async (req, res, next) => {
  try {
    const entry = await findOwnEntry(req);
    if (!entry) return res.status(404).json({ error: 'Entry not found' });
    const learner = await User.findById(entry.learnerId, { alias: 1 }).lean();
    const base = { id: entry._id, learnerAlias: learner ? learner.alias : 'Unknown', status: entry.status, createdAt: entry.createdAt };

    // Paused for safety: the coach is told, but never sees the content.
    if (entry.status === 'safety_stop') return res.json({ ...base, pausedForSafety: true });

    const traps = await Trap.find({}).lean();
    const working = rounds.workingRound(entry);
    const latest = await rounds.latestRewrite(entry._id);
    const viewRound = working || entry.round || 1;
    const [review, draft, history, summary] = await Promise.all([
      CoachReview.findOne({ entryId: entry._id, round: viewRound }).lean(),
      Question.findOne({ entryId: entry._id, round: viewRound }).lean(),
      roundHistory(entry, traps),
      saveSnapshot(entry),
    ]);
    res.json({
      ...base,
      round: entry.round || 1,
      maxRounds: rounds.MAX_ROUNDS,
      workingRound: working, // null = nothing to prepare (question sent, or finished)
      canAskMore: entry.status === 'rewritten' && (entry.round || 1) < rounds.MAX_ROUNDS,
      summary: { sections: summary.sections, facts: summary.facts, tip: summary.tip, generatedAt: summary.generatedAt },
      scenarioType: entry.scenarioType,
      thoughtText: entry.thoughtText,
      reasonsText: entry.reasonsText,
      latestRewrite: latest ? latest.text : null,
      highlightFields: rounds.highlightFields(entry, viewRound, latest),
      history,
      hasQuestion: Boolean(draft),
      review: review && {
        highlightedText: review.highlightedText,
        trapKey: review.trapKey,
        intendedNotice: review.intendedNotice,
        privateNote: review.privateNote,
        toolKey: review.toolKey || null,
        createdAt: review.createdAt,
      },
    });
  } catch (err) {
    next(err);
  }
});

// Save (or update) A's review for the round being prepared: highlighted line, trap, notice line, note.
router.put('/entries/:id/review', async (req, res, next) => {
  try {
    const entry = await findOwnEntry(req);
    if (!entry) return res.status(404).json({ error: 'Entry not found' });
    if (entry.status === 'safety_stop') return res.status(409).json({ error: 'This entry is paused for safety' });
    const round = rounds.workingRound(entry);
    if (!round) {
      return res.status(409).json({
        error: entry.status === 'rewritten' ? `This thought has had all ${rounds.MAX_ROUNDS} rounds. Finish and score it.` : 'There is nothing to prepare: the question has been sent',
      });
    }

    const highlightedText = clean(req.body.highlightedText);
    const trapKey = clean(req.body.trapKey);
    const intendedNotice = clean(req.body.intendedNotice);
    const privateNote = clean(req.body.privateNote);
    const toolKey = clean(req.body.toolKey) || null;
    const { LIMITS } = CoachReview;
    const fields = rounds.highlightFields(entry, round, await rounds.latestRewrite(entry._id));

    const errors = [];
    if (!highlightedText) errors.push('Highlight a line first');
    else if (!Object.values(fields).some((t) => t.includes(highlightedText))) {
      errors.push(round > 1 ? 'The highlighted text must come from their latest version' : 'The highlighted text must come from the thought or the reasons');
    }
    if (!trapKey || !(await Trap.exists({ key: trapKey }))) errors.push('Choose a thinking trap');
    if (!intendedNotice) errors.push('Write what you want them to notice');
    if (intendedNotice.length > LIMITS.intendedNotice) errors.push(`Keep the notice line under ${LIMITS.intendedNotice} characters`);
    if (privateNote.length > LIMITS.privateNote) errors.push(`Keep the private note under ${LIMITS.privateNote} characters`);
    if (toolKey && !TOOLS.some((t) => t.key === toolKey)) errors.push('Choose a thinking tool from the list');
    if (errors.length) return res.status(400).json({ error: errors.join('. ') });

    const review = await CoachReview.findOneAndUpdate(
      { entryId: entry._id, round },
      {
        $set: { highlightedText, trapKey, intendedNotice, privateNote, toolKey, updatedAt: new Date() },
        $setOnInsert: { entryId: entry._id, round, coachId: req.user._id, createdAt: new Date() },
      },
      { upsert: true, returnDocument: 'after', runValidators: true }
    );
    res.json({ saved: true, reviewId: review._id, round });
  } catch (err) {
    next(err);
  }
});

// ---------- Question + intent check + approve (per round) ----------

function aiError(res, err) {
  const msg = err instanceof ai.AIReplyError ? `${err.message}. Try again.` : gemini.describeError(err);
  console.warn(`[ai] ${err.message.slice(0, 200)}`);
  return res.status(502).json({ error: `The AI could not do this: ${msg}` });
}

// Loads what the question routes need for one round, or sends the right error and returns null.
// `forView` allows looking at an already-sent question.
async function loadForQuestion(req, res, { forView = false } = {}) {
  const entry = await findOwnEntry(req);
  if (!entry) return res.status(404).json({ error: 'Entry not found' }), null;
  if (entry.status === 'safety_stop') return res.status(409).json({ error: 'This entry is paused for safety' }), null;
  const asked = Number(req.query.round);
  let round = rounds.workingRound(entry);
  if (forView && Number.isInteger(asked) && asked >= 1 && asked <= rounds.MAX_ROUNDS) round = asked;
  else if (forView && !round) round = rounds.lastSentRound(entry);
  if (!round) return res.status(409).json({ error: 'There is no question to prepare right now' }), null;
  const review = await CoachReview.findOne({ entryId: entry._id, round });
  if (!review) return res.status(409).json({ error: 'Save your review first' }), null;
  const question = await Question.findOne({ entryId: entry._id, round });
  const latest = await rounds.latestRewrite(entry._id);
  // In round 2+, the latest rewrite is the one before this round's question.
  const before = round > 1 ? await Rewrite.findOne({ entryId: entry._id, round: round - 1 }).lean() : null;
  return { entry, review, question, round, latest: before || latest };
}

const currentText = (q) => q.finalText ?? q.aiDraftText;
const isStale = (q, review) => Boolean(review.updatedAt && q.generatedAt && review.updatedAt > q.generatedAt);

// The intent check only ever sees the learner's current text and the question.
// The warnings shown on the Check-the-question screen: from the AI meaning check, plus the app's own
// check that the question doesn't name the trap or copy the coach's private words.
function questionWarnings({ question, review, entry, learnerText, traps }) {
  const ic = question.intentCheck;
  const guessed = traps.find((t) => t.key === ic.guessedTrap);
  const warnings = [];
  if (!ic.pending && ic.trapMatched === false) warnings.push(`The check read this as a different trap ("${guessed ? guessed.plainLabel : ic.guessedTrap}"). If you still mean yours, ask the AI to change it or write a new one.`);
  if (!ic.pending && ic.givesAnswer) warnings.push('It may hand them the answer instead of asking. Write a new one.');
  if (!ic.pending && ic.comfortOnly) warnings.push('It may only reassure them, without asking them to think. Write a new one.');
  warnings.push(...leakWarnings({ questionText: currentText(question), review, entry: { thoughtText: learnerText.thoughtText, reasonsText: `${entry.thoughtText} ${entry.reasonsText}` }, traps }));
  return warnings;
}

async function intentFields(learnerText, review, questionText) {
  const check = await ai.checkIntent({ thoughtText: learnerText.thoughtText, questionText });
  return { ...check, trapMatched: ai.trapMatched(review.trapKey, check.guessedTrap) };
}

// Generate (first time) or Regenerate for the round being prepared. Prompt 1, then Prompt 2 separately.
router.post('/entries/:id/question', async (req, res, next) => {
  try {
    const loaded = await loadForQuestion(req, res);
    if (!loaded) return;
    const { entry, review, question, round, latest } = loaded;
    if (question && question.sentAt) return res.status(409).json({ error: 'This round\'s question has already been sent' });

    const [learner, trap] = await Promise.all([
      User.findById(entry.learnerId, { occupation: 1 }).lean(),
      Trap.findOne({ key: review.trapKey }).lean(),
    ]);
    if (!trap) return res.status(409).json({ error: 'The chosen trap no longer exists. Edit the review.' });
    const learnerText = await rounds.learnerTextForRound(entry, round, latest);
    // "Ask the AI to change it": a fixed request, never words the coach typed for the learner.
    const request = req.body && req.body.request;
    if (request && !REWORD[request]) return res.status(400).json({ error: 'Unknown change request' });
    const noteForAI = [review.privateNote || '', request ? `Coach's request for this version: ${REWORD[request]}` : '']
      .concat(request && question ? [`The previous version was: "${currentText(question)}"`] : [])
      .filter(Boolean)
      .join('\n');

    let questions;
    try {
      questions = await ai.writeQuestions({
        thoughtText: learnerText.thoughtText,
        reasonsText: learnerText.reasonsText,
        scenarioType: entry.scenarioType,
        occupationCategory: learner?.occupation?.category || 'unknown',
        occupationDetail: learner?.occupation?.detail || 'none',
        highlightedText: review.highlightedText,
        trapPlainLabel: trap.plainLabel,
        trapDefinition: trap.definition,
        intendedNotice: review.intendedNotice,
        privateNote: noteForAI,
      });
    } catch (err) {
      return aiError(res, err);
    }
    // The meaning check runs next, as its own step (POST .../question/check), so the coach sees the
    // question straight away instead of waiting for both AI calls.

    const attempts = (question?.intentCheck?.attempts || 0) + 1;
    await Question.findOneAndUpdate(
      { entryId: entry._id, round },
      {
        $set: {
          reviewId: review._id,
          aiDraftText: questions.join('\n'),
          generatedAt: new Date(),
          finalText: null,
          coachApproved: false,
          intentCheck: { guessedTrap: null, aiNoticeGuess: null, trapMatched: null, givesAnswer: null, comfortOnly: null, coachSaysNoticeMatches: null, attempts, pending: true },
        },
        $setOnInsert: { entryId: entry._id, round },
      },
      { upsert: true, runValidators: true }
    );
    res.json({ ok: true, round, redirect: `/coach/approve/${entry._id}` });
  } catch (err) {
    next(err);
  }
});

// Everything the Approve screen shows (the round being prepared, or ?round=N to look at a sent one).
router.get('/entries/:id/question', async (req, res, next) => {
  try {
    const loaded = await loadForQuestion(req, res, { forView: true });
    if (!loaded) return;
    const { entry, review, question, round, latest } = loaded;
    if (!question) return res.status(404).json({ error: 'No question yet. Write one from the Review screen.' });

    const traps = await Trap.find({}).lean();
    const coachTrap = traps.find((t) => t.key === review.trapKey);
    const guessed = traps.find((t) => t.key === question.intentCheck.guessedTrap);
    const ic = question.intentCheck;
    const text = currentText(question);
    const learnerText = await rounds.learnerTextForRound(entry, round, latest);
    const warnings = questionWarnings({ question, review, entry, learnerText, traps });

    res.json({
      entryId: entry._id,
      round,
      maxRounds: rounds.MAX_ROUNDS,
      thoughtText: learnerText.thoughtText, // what the learner has in front of them this round
      isLatestVersion: round > 1,
      learnerAlias: (await User.findById(entry.learnerId, { alias: 1 }).lean())?.alias || 'Unknown',
      review: {
        trapKey: review.trapKey,
        trapLabel: coachTrap ? coachTrap.plainLabel : review.trapKey,
        intendedNotice: review.intendedNotice,
        highlightedText: review.highlightedText,
      },
      tool: (() => { const t = TOOLS.find((x) => x.key === review.toolKey); return t ? { title: t.title, text: t.text } : null; })(),
      question: {
        text,
        aiDraftText: question.aiDraftText,
        attempts: ic.attempts,
        guessedTrap: ic.guessedTrap,
        guessedTrapLabel: guessed ? guessed.plainLabel : ic.guessedTrap,
        aiNoticeGuess: ic.aiNoticeGuess,
        trapMatched: ic.trapMatched,
        givesAnswer: ic.givesAnswer,
        comfortOnly: ic.comfortOnly,
        coachSaysNoticeMatches: ic.coachSaysNoticeMatches,
        pending: Boolean(ic.pending),
        stale: isStale(question, review),
        sentAt: question.sentAt,
      },
      warnings,
    });
  } catch (err) {
    next(err);
  }
});

// There is no free-text edit: the coach's own words never reach the learner (SPEC section 4).
// To change the wording, the coach asks the AI with a fixed request (see POST .../question, body.request).

// Step 2 of writing a question: the blind meaning check (Prompt 2), as its own call.
router.post('/entries/:id/question/check', async (req, res, next) => {
  try {
    const loaded = await loadForQuestion(req, res);
    if (!loaded) return;
    const { entry, review, question, round, latest } = loaded;
    if (!question) return res.status(404).json({ error: 'No question yet' });
    if (question.sentAt || !question.intentCheck.pending) return res.json({ ok: true, alreadyChecked: true });
    const text = currentText(question);
    let intent;
    try {
      intent = await intentFields(await rounds.learnerTextForRound(entry, round, latest), review, text);
    } catch (err) {
      return aiError(res, err);
    }
    // Only save if the question hasn't been replaced meanwhile (e.g. "Write a new one" clicked twice).
    await Question.updateOne(
      { _id: question._id, aiDraftText: question.aiDraftText, 'intentCheck.pending': true },
      { $set: { intentCheck: { ...intent, coachSaysNoticeMatches: null, attempts: question.intentCheck.attempts, pending: false } } }
    );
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
    const { entry, review, question, round, latest } = loaded;
    if (!question) return res.status(404).json({ error: 'No question yet' });
    if (question.sentAt) return res.status(409).json({ error: 'This question has already been sent' });
    if (question.intentCheck.pending) return res.status(409).json({ error: 'The meaning check is still running' });
    if (typeof req.body.matches !== 'boolean') return res.status(400).json({ error: 'Answer yes or no' });
    const traps = await Trap.find({}).lean();
    const learnerText = await rounds.learnerTextForRound(entry, round, latest);
    const aiWarned = questionWarnings({ question, review, entry, learnerText, traps }).length > 0;
    question.intentCheck.coachSaysNoticeMatches = req.body.matches;
    question.checkLog = withAnswer(question.checkLog.map((c) => c.toObject()), { attempt: question.intentCheck.attempts, aiWarned, coachSays: req.body.matches, answeredAt: new Date() });
    await question.save();
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// Approve and send this round's question. The coach must have answered "Same meaning?" with yes: a
// "no" means their meaning didn't get through, so they reword it or write a new one first. AI warnings
// alone don't block (the coach can overrule a false alarm), and the question must match the review.
router.post('/entries/:id/question/approve', async (req, res, next) => {
  try {
    const loaded = await loadForQuestion(req, res);
    if (!loaded) return;
    const { entry, review, question, round } = loaded;
    if (!question) return res.status(404).json({ error: 'No question yet' });
    if (question.sentAt) return res.status(409).json({ error: 'This question has already been sent' });
    if (question.intentCheck.pending) return res.status(409).json({ error: 'Wait for the meaning check to finish' });
    if (isStale(question, review)) return res.status(409).json({ error: 'You changed the review after this question was made. Write a new one first.' });
    if (question.intentCheck.coachSaysNoticeMatches == null) return res.status(400).json({ error: 'Answer "Same meaning?" first' });
    if (question.intentCheck.coachSaysNoticeMatches === false) return res.status(409).json({ error: 'You said the meaning didn\'t come through. Ask the AI to change it or write a new one, then check again.' });

    // Only one approve can win: round 1 from "waiting", later rounds from "rewritten".
    const from = round === 1 ? { status: 'waiting' } : { status: 'rewritten', round: round - 1 };
    const moved = await Entry.updateOne({ _id: entry._id, ...from }, { $set: { status: 'question_sent', round } });
    if (moved.modifiedCount !== 1) return res.status(409).json({ error: 'This thought has moved on. Go back to the queue.' });

    // Any AI scores made before deciding on another round are out of date now.
    if (round > 1) await Score.deleteMany({ entryId: entry._id, coachConfirmed: false });

    question.finalText = currentText(question);
    question.coachApproved = true;
    question.sentAt = new Date();
    await question.save();
    res.json({ ok: true, redirect: '/coach' });
  } catch (err) {
    next(err);
  }
});

// ---------- Finish: scoring + score check ----------

// The text the scorer reads. "first" = the thought and reasons as first written, before any coaching.
// "rewrite" = their final version, after the last round.
function draftText(entry, finalRewrite, draftType) {
  return draftType === 'first' ? `Thought: ${entry.thoughtText}\nReasons: ${entry.reasonsText}` : finalRewrite.text;
}

async function loadForScoring(req, res) {
  const entry = await findOwnEntry(req);
  if (!entry) return res.status(404).json({ error: 'Entry not found' }), null;
  if (entry.status === 'safety_stop') return res.status(409).json({ error: 'This entry is paused for safety' }), null;
  if (!['rewritten', 'scored'].includes(entry.status)) return res.status(409).json({ error: 'The learner has not rewritten this thought yet' }), null;
  const finalRewrite = await rounds.latestRewrite(entry._id);
  if (!finalRewrite) return res.status(409).json({ error: 'No rewrite found for this entry' }), null;
  return { entry, finalRewrite };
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

// Runs the AI scorer (Prompt 3) on any draft that has no score yet. A confirmed score is never re-scored.
router.post('/entries/:id/scores', async (req, res, next) => {
  try {
    const loaded = await loadForScoring(req, res);
    if (!loaded) return;
    const { entry, finalRewrite } = loaded;
    const existing = await Score.find({ entryId: entry._id }).lean();
    const missing = ['first', 'rewrite'].filter((d) => !existing.some((s) => s.draftType === d));
    for (const draftType of missing) {
      let result;
      try {
        result = await ai.scoreDraft({ draftType, draftText: draftText(entry, finalRewrite, draftType) });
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
    const { entry, finalRewrite } = loaded;
    const traps = await Trap.find({}).lean();
    const [learner, scores, history] = await Promise.all([
      User.findById(entry.learnerId, { alias: 1 }).lean(),
      Score.find({ entryId: entry._id }).lean(),
      roundHistory(entry, traps),
    ]);
    const first = history[0];
    res.json({
      entryId: entry._id,
      learnerAlias: learner ? learner.alias : 'Unknown',
      status: entry.status,
      scenarioType: entry.scenarioType,
      roundsUsed: entry.round || 1,
      maxRounds: rounds.MAX_ROUNDS,
      first: { thoughtText: entry.thoughtText, reasonsText: entry.reasonsText, score: scoreView(scores.find((s) => s.draftType === 'first')) },
      rewrite: { text: finalRewrite.text, score: scoreView(scores.find((s) => s.draftType === 'rewrite')) },
      history,
      // Kept for older screens: the first round's question and review.
      question: first ? first.question : null,
      review: first && { trapLabel: first.trapLabel, intendedNotice: first.intendedNotice },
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
    if (scores.length !== 2) return res.status(409).json({ error: 'Both versions need an AI score first' });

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
