# Spec: Coaching Without a Conversation

My spec for Problem 1 of the Wysa Technical Product Intern take-home. It was written before building and kept up to date as the build changed, so it describes what the app does now. Changes from the first version are called out where they matter.

---

## 1. The problem in one line

A coach (A) helps a learner (B) think more clearly, without A and B ever talking directly. A's meaning has to survive whatever sits in between, and we need to be able to tell whether B's thinking improved.

## 2. Scenario

Thinking traps, in the style of CBT. B writes a worrying thought and the reasons behind it. A spots the thinking trap. B gets an open question, never an answer, and writes the thought again. If it's still stuck, A can ask a follow-up, up to three questions per thought. Over time, B should learn to catch traps on their own.

## 3. Assumptions

1. A is a trained peer coach, not a therapist. Coaches are vetted and added by the team; they can't sign themselves up.
2. B is an adult (18+) dealing with everyday stress, not a crisis.
3. B knows a human coach reads their entries, but never learns who the coach is.
4. A never learns B's name, email, photo or location. A sees an alias (like "B-104"), age, a broad occupation from fixed lists, and a summary.
5. B logs simple daily data (mood, sleep, movement) for rich summary to pass on to the coach. In the demo, past weeks are sample data.
6. One coach and one learner in the demo (more learners can sign up; they all go to the one coach).
7. Coaching is asynchronous and happens in rounds, never as a chat.

## 4. Core rules

- **No direct channel.** No chat between A and B, not even through the AI. B never writes to A; B only writes new versions of their own thought. Test: if we took the AI away, would A and B be having a conversation? If yes, it's wrong.
- **A's own words never reach B.** B only sees an AI-worded question that A has approved after a meaning check. A can ask the AI to reword it, but can't type it. Thinking tools A can attach are written into the app, not by A.
- **At most three questions per thought.** That's what keeps rounds from turning into a conversation.
- **The AI never gives B the answer.** It only asks open questions.
- **No raw journal text goes to A.** Notes are described ("exam stress mentioned 3 times"), never quoted.
- **The summary gives context, not conclusions.** It never suggests which trap B is in.
- **Safety first.** Every entry and every rewrite passes the safety check before anything else.

## 5. Roles and accounts

- **Coach (A):** reviews thoughts, tags traps, says what B should notice, approves questions, decides on follow-ups, confirms scores. Created only by `scripts/seed.js`; there is no coach sign-up.
- **Learner (B):** checks in daily, writes thoughts, answers questions, sees friendly progress. Signs up with email, password, age and occupation, reads a consent page, then lands on Home. Each new learner is assigned to the seeded coach.
- No admin role in this build.

## 6. Main flow

1. B checks in (mood, sleep, movement, an optional private note).
2. If mood has been low for three or more days in a row, B sees a gentle prompt to write the worry down.
3. B writes the thought, the reasons and the topic. **Safety check.**
4. A opens it and sees B's text plus the five-section summary.
5. A clicks the line to work on, picks a trap, writes "I want B to notice: ___", and can add a private note and a thinking tool.
6. The AI writes one or two open questions. The question appears straight away; the **meaning check** runs while A reads it. A sends it, asks the AI to reword it, or has it write a new one.
7. B reads the question and writes the thought again. **Safety check.**
8. A reads the new version and either asks one more question (back to step 5, highlighting a line in the new version) or finishes. Up to three rounds.
9. The AI scores B's first version and final version. A confirms or corrects each score.

## 7. Thinking traps

The plain label is shown to both A and B. The formal name is shown to A only, in brackets.

| key | plain label | formal name | definition |
|---|---|---|---|
| overgeneralising | One bad event means everything | overgeneralising | One bad event becomes "always" or "everything" |
| mind_reading | Guessing what others think | mind reading | Assuming you know what others think |
| catastrophising | Jumping to the worst case | catastrophising | Jumping to the worst possible outcome |
| all_or_nothing | Perfect or useless, no middle | all-or-nothing | Only total success or total failure |
| emotional_reasoning | "I feel it, so it's true" | emotional reasoning | Treating a feeling as proof of a fact |
| other | Other / not sure | — | A explains in the notice line |

Topics (scenario types): study, work, relationship, money, other.

## 7a. Occupation

Occupation is who B is; the topic is what this thought is about. They're separate. Occupation is kept broad on purpose so it can't identify B: fixed dropdowns only, no company, job title or city.

| category | detail options |
|---|---|
| student | college, postgraduate |
| working | IT, healthcare, education, business, government, other |
| job_seeking | fresher, career_change |
| other | — |

## 8. Data model (MongoDB)

Dates for check-ins, summaries and episodes are `"YYYY-MM-DD"` strings in the app's timezone (Asia/Kolkata by default), as in the Twin project.

**Context layer**

- **users**: role (coach | learner), alias, email, passwordHash, age, occupation {category, detail}, consent {given, date}, coachId (learners only)
- **checkIns**: userId, date, mood (1–5), sleepHours, exercised, exerciseMinutes, note (private, never shown to A)
- **dailySummaries**: userId, date, mood, sleepHours, exercised, flags {lowMood, lowSleep}
- **weeklySummaries**: userId, weekStart, daysLogged, avgMood, avgSleep, exerciseDays, changeVsLastWeek {moodPct, sleepPct}, noteThemes [{theme, count}] (never raw text)
- **episodes**: userId, type, startDate, endDate, days, userReason (from a fixed list), status (open | closed)
- **relationships**: userId, pair (e.g. "sleep → mood"), strength, daysOfData, confidence, isSample

**Coaching**

- **traps**: key, plainLabel, formalName, definition, addedBy
- **entries**: learnerId, coachId, scenarioType, thoughtText, reasonsText, status (waiting | question_sent | rewritten | scored | safety_stop), round (1–3), createdAt
- **coachReviews** (one per entry per round): entryId, round, coachId, highlightedText, trapKey, intendedNotice, privateNote, toolKey (optional thinking tool), createdAt, updatedAt
- **questions** (one per entry per round): entryId, round, reviewId, aiDraftText, generatedAt, intentCheck {guessedTrap, aiNoticeGuess, trapMatched, givesAnswer, comfortOnly, coachSaysNoticeMatches, attempts, pending}, finalText, coachApproved, sentAt
- **rewrites** (one per entry per round): entryId, round, text, createdAt
- **scores** (first version and final version): entryId, draftType (first | rewrite), namedTrap, bothSides, balanced (0/1 each), total, reasons, scoredBy, coachConfirmed, corrected (per check), correctedTotal. The AI's own marks are never overwritten, so AI accuracy can be measured later.
- **coachSummaries**: entryId, learnerAlias, sections (the five below), facts (key numbers), tip, generatedAt

Records from before rounds existed are given round 1 automatically when the server starts.

## 9. Analysis

| Module | Status | Rule |
|---|---|---|
| Low-mood episodes | Built | Mood ≤ 2 for 3+ days in a row (both numbers configurable) |
| Week vs week | Built | Averages and % change against last week; note themes counted from a fixed keyword list |
| Relationship discovery | Assumed | Stored as sample output with `isSample: true` and a confidence label |

## 10. The coach's summary

Shown on the Review screen, saved as a snapshot when B writes the thought:

1. **Why now:** the low-mood streak, if any, and B's reason (from a fixed list).
2. **This week vs last:** mood, sleep and movement, with % change, and note themes.
3. **Link found:** a relationship and its confidence (sample data in the demo).
4. **Profile:** age, occupation and the topic of this thought.
5. **Coaching so far:** the traps A tagged before, as a list, and how often B has since caught their own pattern.

On top of these, key numbers appear as small chips, plus one tip on how to pitch the question (tone only, never which trap). Rules: no name, photo or location; notes described, never quoted; no suggested trap; one screen long. It's built from templates, with no AI involved.

## 11. AI components

All four prompts are written by hand and kept in `/prompts`; the app reads them word for word. Model: Google Gemini over REST, the same client as Twin. The default is `gemini-flash-lite-latest` because it's fast (about a second to write a question) and has a bigger free quota. If a model is busy or out of quota, the app switches to another and avoids the busy one for a few minutes.

1. **Question writer:** in: B's current text, the highlighted line, the trap, the notice line, the private note (plus, in later rounds, B's first version and the questions already asked). Out: one or two open questions. Must never give the answer, never quote A, and use plain, kind language.
2. **Intent check** (a separate call): in: B's current text and the question only, never A's trap, notice or note. Out: which trap it thinks the question points at, a one-line "this question wants B to notice…", and flags for giving the answer or only comforting. A compares this with their own notice line and answers "Do the two boxes say the same thing?". A warning badge appears if the trap doesn't match, a flag is raised, or the question names the trap or copies A's private words.
3. **Scorer:** in: one draft. Out: namedTrap, bothSides, balanced (0/1 each) with a one-line reason each. The total is worked out by the app.
4. **Safety check:** in: B's text. Out: safe or crisis, with a reason. It runs with a keyword list; if either flags a crisis, or the AI call fails, the entry is paused (fail safe).

Two prompts were changed after testing on the real model, with a note at the top of each file:

- **Intent check:** it passed an off-topic question by reading B's thought into it. I added a rule to judge only what the question itself says, plus examples.
- **Scorer:** it took a point off learners whose worry was honestly true. It now credits a worry that is weighed fairly and comes with a plan.

## 12. Screens

**Shared:** Login (with learner sign-up, and an explanation of the idea), Consent (learners, first time).

**Learner:** Home (check-in, low-mood prompt, "your turn" banner, list of thoughts), Write, Reflect (the question, an optional thinking tool, the rewrite box, and the journey so far), Your progress (traps caught on their own, one careful insight, mood and sleep charts, no scores), Get help now (safety screen).

**Coach:** Queue (what needs them, with counts), Review (highlight, trap, notice line, private note, thinking tool, summary), Check the question (meaning check side by side, reword buttons, send), What next? (ask one more or finish), Score check (first vs final version), Learner dashboard (progress over weeks).

## 13. Measuring improvement

- **Main measure:** the score of B's first version over the weeks, before any coaching.
- **Per thought:** first version vs final version, and how many questions it took (fewer over time means B gets there sooner).
- **Like with like:** results by topic, since some topics are harder.
- **Caught on their own:** first versions where B already noticed the pattern. This is what B sees, as encouragement, never as a score.
- **Human in the loop:** the AI scores and the coach confirms or corrects every score.
- **Mood is shown alongside, never as the measure.**

## 14. Safety

- A safety check runs on every entry and rewrite (a keyword list plus the AI). The keyword check matches spelled-out forms too ("do not want to be alive"); a demo run showed it was missing them.
- On a crisis: coaching stops on that entry and B sees the Safety screen. The coach sees only "Paused for safety".
- A crisis phrase in a private check-in note shows B a support message; notes are never coached.
- The helpline is read from settings only and must come from an official source (for India, Tele-MANAS on the Ministry of Health site). Until it's set, the screen tells B to call their local emergency number.

## 15. Sample data

`npm run sample` builds three weeks for B-104 (age 22, college student), dated from today: 20 days of check-ins with a five-day exam-week episode, six coached thoughts whose first versions improve from 0 to 3, early ones needing two rounds and later ones one, one coach correction, one new thought waiting for the live demo, and a sample "sleep → mood" link. All hand-written, with no AI calls.

## 16. Test sets

- **Intent check** (`eval/intent-check/`): 22 cases, 10 good questions and 12 bad ones (give the answer, comfort only, drift off topic, wrong trap). On `gemini-flash-lite-latest`: 12 of 12 bad caught, 1 of 10 good wrongly flagged.
- **Scorer** (`eval/scorer/`): 12 drafts, including a fair worry, a fake-positive, a too-short reply and one that tries to instruct the AI. 11 of 12 scored exactly as expected.
- Both are small and written by me, so they're a sanity check, not proof.

## 17. Build phases

All eight phases are done, each tested and committed before the next:

| Phase | What | Done when |
|---|---|---|
| 1 | Data model, seed script, login, learner sign-up | Both roles can log in; no coach sign-up |
| 2 | Learner writes a thought | Saved correctly (the keyword safety check came in here too) |
| 3 | Coach queue and review | Coach can tag and write the notice line |
| 4 | AI question, intent check, approve | The check flags a bad question |
| 5 | Learner reflect and rewrite | The full loop completes |
| 6 | Scoring and score check | Scores are sensible and the coach can correct them |
| 7 | Check-in, episodes, weekly summary, coach summary | Summary is clean, with no identity |
| 8 | Dashboards, safety screen, consent, sample data | The full demo runs |

After the phases, based on my own testing: up to three rounds per thought, removing free-text editing, thinking tools, the scorer change for fair worries, faster question generation, and a redesign of every screen.

## 18. Out of scope (next steps)

- Prediction and clustering; real relationship discovery
- An admin role to vet coaches, multiple coaches, coach assignment
- Notifications, a mobile app
- Real user testing, and comparing progress across occupations (needs many learners)

## 19. Known limits

1. Improvement can't be proven in a week, so the demo's weeks are sample data.
2. Relationship discovery is weak with little data, so it's shown as sample output.
3. The coach has to be trained: a wrong judgment means wrong coaching, even when the intent survives.
4. B is anonymous to A, so there's no personal relationship.
5. AI scoring can be wrong; the coach confirms every score.
6. The safety check is basic (keywords plus one AI call), not clinical-grade.
7. Three rounds per thought is the closest the product gets to a dialogue; the cap matters.
8. One coach in the demo.

## 20. AI log

I built this together with an AI coding assistant (Claude Code). I wrote the spec, the four prompts and the decisions; the AI wrote most of the code, phase by phase, and tested each piece before we moved on. Whenever it hit a question the spec didn't answer, or something that needed my judgment (which model to use, changing a prompt, removing a feature), it stopped and asked me. The first column below is what the AI did. The other two are what I checked myself and what I changed or turned down.

| Step | What the AI did | What I checked | What I changed or rejected |
|---|---|---|---|
| 1. Accounts | Set up the database, the coach and demo learner, logging in, and learner sign-up. Sign-up only allows adults and fixed occupation choices, and nobody can make themselves a coach. On review it also fixed a login problem that would have shown up once the app was online. | Asked for a review of this phase before moving on. | Kept coach sign-up out, as in my spec: coaches only come from the seed script. |
| 2. Writing a thought | Built the screen where the learner writes a worry and why. The keyword safety check runs before the entry is saved. | That an unsafe entry is stopped before it's saved. | Moved the keyword safety check up into this phase instead of leaving it for the end. |
| 3. Coach review | Built the coach's queue and review screen: pick the line, choose the trap, say what the learner should notice. A coach only sees their own learners, and paused entries never show their text. | Reviewed a real entry on the live site and asked why it was "Guessing what others think" and not "I feel it, so it's true", and what to write as the notice line. | On the live site my highlight didn't register; I reported it and it was fixed. I later asked what the highlight is even for, so the screen now explains it. |
| 4. The AI question | Connected Gemini (the same setup as my Twin project) and built the question, the separate meaning check and the screen to approve it. Testing on the real model showed the meaning check let an off-topic question through, so we changed that prompt with my go-ahead. | Pointed it to my Twin project for the Gemini setup, added the API key myself, and read the test where an off-topic question got through. | Approved the meaning-check prompt change. Noticed a visible wait while the question was written, which led to the faster model and showing the question before the check finishes. |
| 5. The learner's answer | Built the screen where the learner reads the question and writes the thought again, with the safety check on every answer. We ran the whole loop on the real model. | Ran a full thought as coach and learner on the live site: one question, one rewrite, then it closed. | One question felt too little, so I asked for up to three per thought. The learner's waiting text felt like a chat, so it was made calmer. |
| 6. Scoring | Built the scoring and the coach's score check. The AI's marks stay saved next to any correction I make. | Scored a thought where the worry was honestly true (she had been angry before). It got 1 out of 3. | Asked for the scorer prompt to credit a fair worry with a plan; I approved the change, and the same answer now scores 3 out of 3. Asked what "(you changed it)" meant, so it's now in plain words. |
| 7. Context for the coach | Built daily check-ins, low-mood streaks, the weekly picture and the five-part summary, and checked that no email or private note leaks into it. | Read the summary on the review screen and asked for every number to say "out of" what. | Asked for a richer summary and for past traps as a list. When the list broke (one word per line), I sent a screenshot and it was fixed. |
| 8. Finishing the demo | Added consent, the safety screen, progress pages with charts, and sample data. A full run on an empty database caught a gap in the safety words ("do not want to be alive"), which it fixed. | Asked how "1.5 out of 3 this week" and "+1.5" were worked out on the dashboard. | Asked for clearer labels, a simpler progress line for the learner, and no pencil symbol or emoji hints, which looked AI-made. |
| Test sets | Wrote small test sets for the meaning check (22 cases) and the scorer (12 drafts), and ran them on the real model. | Asked for a test set so the meaning check is measured, not just trusted. | Nothing changed yet. They're small and I wrote them myself, so they're a sanity check; bigger sets written by someone else are a next step. |
| Going online | Set up hosting on Render and Atlas and wrote the deploy guide. It also made the setup refuse the public demo passwords on a live database. | Deployed it myself on Render and Atlas, ran the seed, and fixed the setup errors I hit (missing session secret, Atlas network access). | Kept the helpline empty until I can confirm the number from an official source. |
| After my own testing | I used the app and sent notes. From those: a redesign of every screen; up to three questions per thought; taking out free-text editing (it let my own words reach the learner); thinking tools and "reword" buttons instead; a fairer scoring rule for worries that are actually true (prompt change I approved); and faster question writing. | Used the app as both coach and learner and wrote 14 notes by hand. | Rejected the first UI: the text read like the AI describing its own code, so I asked for a redesign that tells people what to do. Spotted that "Edit wording" let my words reach the learner, so it was removed. My idea of a note to the learner became a fixed list of thinking tools, so my words still don't reach them. |
