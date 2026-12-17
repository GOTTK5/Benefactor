# SPEC.md — Coaching Without a Conversation

Project brief for the Wysa Technical Product Intern take-home (Problem 1).
Claude Code: read this file before every phase. Follow it. If something here is unclear or seems wrong, ask instead of guessing.

---

## 1. The problem (in one line)

Build a platform where a coach (A) helps a learner (B) think better, without A and B ever talking directly. A's meaning must survive the middle layer, and we must be able to tell whether B's thinking improved.

## 2. Scenario

**Thinking traps (CBT-style).** B writes a worrying thought and the reasons behind it. A spots the thinking trap. B gets an open question (never an answer) and rewrites the thought. Over time, B should learn to catch traps alone.

## 3. Assumptions (state these in the writeup)

1. A is a trained peer coach, not a therapist. Coaches are vetted and added by the team, so they cannot sign up themselves.
2. B is an adult with everyday stress, not in crisis.
3. B knows a human coach reads their entries, but never learns who the coach is.
4. A never learns B's name, photo or location. A sees only an alias (e.g. "B-104"), age, a broad occupation (category + detail, from fixed lists) and a summary.
5. B already logs simple daily data (as in my Twin project). In the demo, past weeks are sample data.
6. 1 coach : 1 learner in the demo.
7. Coaching is async and happens in rounds, never chat.

## 4. Core rules (never break these)

- **No direct channel.** No chat between A and B, not even through the AI. Test: if you remove the AI, would A and B be having a conversation? If yes, it's wrong.
- **A's raw words never reach B.** Only the AI-written, A-approved question does.
- **The AI never gives B the answer.** It only asks open questions.
- **No raw journal text goes to A.** Notes are described ("exam stress mentioned 3 times"), never quoted.
- **The summary gives context, not conclusions.** It never suggests which trap B is in.
- **Safety first.** Every B entry passes the safety check before anything else.

## 5. Roles

- **Coach (A):** reviews entries, tags traps, writes intent, approves questions, confirms scores.
- **Learner (B):** checks in daily, writes thoughts, answers questions, rewrites, sees progress.
- No admin role in this build.

**How accounts are created**
- **Coach:** no public signup. Accounts are created by a seed script (`scripts/seed.js`).
- **Learner:** public signup (email, password, age, occupation dropdowns) → Consent screen → Home. Each new learner is assigned to the seeded coach.

## 6. Main flow

1. B does the daily check-in (mood, sleep, exercise, optional note).
2. If an episode is detected (e.g. a low-mood streak), B sees a prompt to write an entry.
3. B writes the thought + reasons + scenario type → **safety check**.
4. A opens the entry and sees B's text + the 5-section summary.
5. A highlights a line, picks a trap, writes "I want B to notice: ___", and can add a private note.
6. The AI writes 1–2 open questions → the **intent check** runs → A approves, edits or regenerates.
7. B sees the question(s) and writes a rewrite.
8. The AI scores the first draft and the rewrite → A confirms or corrects each score.

## 7. Thinking traps (fixed list, A can add more)

Plain label is shown to both A and B. The formal name is shown to A only, in brackets.

| key | plainLabel | formalName | definition |
|---|---|---|---|
| overgeneralising | One bad event means everything | overgeneralising | One bad event becomes "always" or "everything" |
| mind_reading | Guessing what others think | mind reading | Assuming you know what others think |
| catastrophising | Jumping to the worst case | catastrophising | Jumping to the worst possible outcome |
| all_or_nothing | Perfect or useless, no middle | all-or-nothing | Only total success or total failure |
| emotional_reasoning | "I feel it, so it's true" | emotional reasoning | Treating a feeling as proof of a fact |
| other | Other / not sure | — | A explains in the "notice" line |

Scenario types: `study`, `work`, `relationship`, `money`, `other`.

## 7a. Occupation layer

Occupation is **who B is**. Scenario type is **what this thought is about**. They are separate fields.
Kept broad on purpose so it can't identify B: fixed dropdowns only, no company, no job title, no city.

| category | detail options |
|---|---|
| student | college, postgraduate |
| working | IT, healthcare, education, business, government, other |
| job_seeking | fresher, career_change |
| other | — |

Used for: the coach summary (Profile section), so A can pitch the question to B's situation. Later, with many learners: comparing improvement by occupation (next steps).

## 8. Data model (MongoDB)

Field names can be matched to the Twin codebase.

### Part 1 — Context layer (Twin-style)

**users**
- `role`: "coach" | "learner"
- `alias`: e.g. "B-104" (the only label A sees)
- `email`, `passwordHash`
- `age`
- `occupation`: { category, detail } (fixed lists only, never free text; see section 7a)
- `consent`: { given: Boolean, date: Date }
- `coachId`: learners only

**checkIns**: `userId, date, mood (1–5), sleepHours, exercised (Boolean), exerciseMinutes, note`

**dailySummaries**: `userId, date, mood, sleepHours, exercised, flags { lowMood, lowSleep }`

**weeklySummaries** (trend / temporal analysis)
- `userId, weekStart`
- `avgMood, avgSleep, exerciseDays`
- `changeVsLastWeek { moodPct, sleepPct }`
- `noteThemes [{ theme, count }]` (never raw text)

**episodes**: `userId, type, startDate, endDate, days, userReason, status ("open" | "closed")`

**relationships**: `userId, pair (e.g. "sleep → mood"), strength, daysOfData, confidence ("low" | "medium" | "high"), isSample (Boolean)`

### Part 2 — Coaching

**traps**: `key, plainLabel, formalName, definition, addedBy ("system" | coachId)`

**entries** (B's first draft)
- `learnerId, coachId, scenarioType`
- `thoughtText, reasonsText`
- `status`: "waiting" | "question_sent" | "rewritten" | "scored" | "safety_stop"
- `createdAt`

**coachReviews**: `entryId, coachId, highlightedText, trapKey, intendedNotice, privateNote, createdAt`

**questions**
- `entryId, reviewId`
- `aiDraftText`
- `intentCheck { guessedTrap, aiNoticeGuess, trapMatched (Boolean), givesAnswer, comfortOnly, coachSaysNoticeMatches (Boolean), attempts }`
- `finalText, coachApproved, editedByCoach, sentAt`

**rewrites**: `entryId, text, createdAt`

**scores**
- `entryId, draftType ("first" | "rewrite")`
- `namedTrap, bothSides, balanced` (0 or 1 each), `total` (0–3)
- `scoredBy: "ai"`, `coachConfirmed (Boolean)`, `correctedTotal`
- `selfRating` (optional)

**coachSummaries**: a saved snapshot of the summary for each entry
- `entryId, learnerAlias`
- `sections { whyNow, weekCompare, linkFound, profile, coachingHistory }`
- `generatedAt`

## 9. Analysis modules

| Module | Build or assume | Rule |
|---|---|---|
| Episodes | **Build** | Simple rule, e.g. mood ≤ 2 for 3+ days in a row (keep the threshold configurable) |
| Temporal (week vs week) | **Build** | Averages and % change vs last week |
| Relationship discovery | **Assume** | Stored as sample output with `isSample: true` and a confidence label |
| Prediction, clustering | **Out of scope** | Listed in "next steps" |

## 10. Summary for the coach (5 sections)

1. **Why now:** the episode and B's stated reason
2. **This week vs last week:** mood, sleep, exercise, with % change
3. **Link found:** a relationship + confidence label
4. **Profile:** age, occupation (category + detail), scenario type
5. **Coaching history:** traps tagged before, and whether B has caught them alone since

Rules: no name, photo or location; journal described, never quoted; no suggested trap; one screen long. Shown on the Review screen. PDF export is optional.

## 11. AI components

All 4 prompts are written by hand and stored in `/prompts`. **Claude Code must not invent or change these prompts.** Placeholders stay until the real text is added.

1. **Question writer**
   - In: B's entry, highlighted text, trap, intendedNotice, privateNote
   - Out: 1–2 open questions
   - Must: never give the answer, never quote A, plain and kind language
2. **Intent check** (a separate call)
   - In: B's thought + the question. Never A's trap, notice line or note.
   - Out: `guessedTrap` (from the trap list) + `aiNoticeGuess` (one line: "This question wants B to notice ___") + flags `gives_answer`, `comfort_only`
   - `trapMatched` = guessedTrap equals A's trapKey (skipped when A picked "other")
   - The app shows A's `intendedNotice` and the AI's `aiNoticeGuess` side by side. A answers "Same meaning?" → saved as `coachSaysNoticeMatches`
   - Warning badge if the trap doesn't match, or if gives_answer or comfort_only is true
3. **Scorer**
   - In: one draft (first or rewrite)
   - Out: `namedTrap, bothSides, balanced` (0/1 each) + a one-line reason for each
4. **Safety check**
   - In: B's text
   - Out: `safe` | `crisis`, plus a reason
   - Runs together with a simple keyword list. If either flags a crisis → `status: "safety_stop"` and B sees the Safety screen.

LLM: same setup as Twin (confirm the model before building).

## 12. Screens

**Shared**
1. Login: sends each role to its own home. Learner signup lives here too (learners only, no coach signup).
2. Consent (B, first time only, right after signup)

**Learner (B)**
3. Home: daily check-in + list of entries with status + episode banner
4. Write: thought, reasons, scenario type
5. Reflect: original thought + coach's question(s) + rewrite box
6. Progress: mood/sleep chart, one carefully worded insight card, traps caught alone (plain labels)
7. Safety: helpline info, coaching paused

**Coach (A)**
8. Queue: waiting entries (alias, scenario type, waiting time)
9. Review: B's entry (highlightable) + summary + trap dropdown + "I want B to notice" + private note → Generate question
10. Approve: question + intent check side by side + match badge → Approve / Edit / Regenerate
11. Score check: first draft vs rewrite + AI marks → coach confirms or corrects
12. Learner dashboard: first-draft scores over weeks, scores by scenario type, recurring traps
13. Trap list (optional): view and add traps

## 13. Measuring improvement

- **Main measure:** first-draft scores over weeks (B's own thinking, before any coaching).
- **Per-entry measure:** first draft vs rewrite.
- **Compare within scenario type** (study vs work vs relationship…).
- **Mood is shown alongside, never as the main measure.**
- The AI scores and the coach confirms every score.
- B sees friendly progress ("You caught 2 traps on your own this week"), never raw scores.

## 14. Safety

- Safety check on every entry and rewrite.
- On crisis: stop coaching, show the Safety screen with a helpline.
- **Helpline number: TO BE VERIFIED from an official source before building. Do not insert a number from memory.**
- The coach is told the entry was paused for safety, but doesn't see its content.

## 15. Sample data

- One learner ("B-104", age 22, occupation: student / college) over 3 weeks of check-ins.
- At least one episode (e.g. exam week).
- First drafts that improve slowly across weeks (e.g. low total → high total).
- Relationship output marked `isSample: true`.

## 16. Intent-check test set

- About 20 cases: entry + trap + intendedNotice + question.
- Include deliberately bad questions: ones that give the answer, comfort only, or drift off target.
- Record how many bad questions the check catches and how many good ones it wrongly flags.

## 17. Build phases

Build one phase at a time. Test, commit, and add a line to the AI log before moving on.

| Phase | Build | Done when |
|---|---|---|
| 1 | Data model + seed script (coach + learner B-104) + login + learner signup | Both roles can log in; a new learner can sign up; no coach signup exists |
| 2 | B: Write entry | Entry is saved correctly |
| 3 | A: Queue + Review | A can tag and write the notice line |
| 4 | AI question + intent check + Approve | The check flags a bad question |
| 5 | Built the Reflect screen (`/learner/entry/:id`): B's thought and reasons, the coach's approved question(s), and a rewrite box. `GET /api/entries/:id` returns only the sent, approved question text, never the AI draft, intent check, trap or coach note. `POST /api/entries/:id/rewrite`: only after a question was sent, one rewrite per entry (unique index), safety check first (keyword + AI), so a crisis rewrite sets the entry to `safety_stop`, sends B to the paused page, and the coach sees only "Paused for safety". Otherwise the entry becomes `rewritten`. Learner home links each entry and highlights ones with a question to answer. Tested: API cases with a fake Gemini (before question, empty, second rewrite, other learner, coach, crisis rewrite), the screen in a headless browser, and one full loop against the real Gemini (entry → review → question → approve → rewrite). Scoring is Phase 6. | | |
| 6 | Added `scoreDraft` (Prompt 3, read word for word): the first draft is sent as "Thought: … / Reasons: …", the rewrite as written; each check must come back as 0/1 (true/false accepted), otherwise it's an error; the total is worked out by the app, not taken from the model. Scores are made when the coach opens the Score check screen (no background job; a failed AI call shows a retry button), once per draft, and a score is never re-made. Score check (`/coach/score/:id`): first draft vs rewrite side by side, the trap, notice line and question for context, and per check a tick box starting at the AI's mark with the AI's reason; Confirm saves both. Queue gets a "Scores to check" list. Added to `scores` (not in section 8): `reasons`, `scoredAt`, `confirmedAt` and per-check `corrected`, so the AI's own marks are never overwritten and AI accuracy can be measured; the score to use is `correctedTotal ?? total`. Entry becomes `scored` when the coach confirms; the learner sees "Done", never a score. Real Gemini: 4/4 hand-made drafts scored as expected (incl. a fake-positive and a half-way rewrite); one full loop scored 0/3 → 3/3 with reasons quoting the learner. | | |
| 7 | Looked at Twin's processing code and followed it: dates are "YYYY-MM-DD" strings in the app timezone (default Asia/Kolkata), so `checkIns.date`, `dailySummaries.date`, `weeklySummaries.weekStart` and episode dates are strings, not Dates. Check-in (learner home): mood 1–5, sleep, exercise (+ minutes), private note; one per day, editable that day. Each check-in runs a pipeline: daily summary (flags lowMood = mood ≤ 2, lowSleep = sleep < 6 h) → episode (mood ≤ 2 for 3+ consecutive days opens one; a good day closes it; editing today's check-in reuses the same episode) → weekly summary (averages, exercise days, % change vs last week, note themes from a fixed keyword list: counts only). Episode banner on Home with a reason picked from a fixed list (my choice, so the reason can't carry identity; free text would have been quoted to the coach). Coach summary: 5 sections built from templates (no AI), saved as a snapshot when the entry is written (never for a paused entry) or on first open. Rules checked by tests: no email/name/note text/alias in the sections, and no trap named unless it's coaching history. Not asked for, but added: a keyword check on check-in notes that shows a support message (no number) if it matches; notes aren't coached, so nothing else happens. "Link found" says "No link found yet" until the Phase 8 sample relationship exists. Tested: 10 new unit tests, 13 days of check-ins through the pipeline + today's via the API (episode opened at 3 days, extended to 4), coach summary scanned for email, a marker word in a note, and note phrases (none found), and both screens in a headless browser. | | |
| 8 | Consent screen after signup (and on login until accepted): learner pages and APIs are blocked until the learner ticks "I agree"; "Not now" logs out; the Safety screen always opens. Safety screen (`/learner/safety`, replaces the basic paused page): **helpline not inserted**: I tried to verify Tele-MANAS on telemanas.mohfw.gov.in and mohfw.gov.in, but both are blocked from this environment, so the number comes only from `HELPLINE_*` settings, and without them the screen says to call the local emergency number and that a helpline is not set up. Learner Progress: "You caught N thinking traps on your own this week" (first drafts the coach confirmed as noticing the pattern, labelled with the trap the coach tagged), one insight from the learner's own check-ins (only with 3+ days each side and a 0.5 gap, worded "pattern, not proof"), mood and sleep charts (two separate charts, no dual axis); never a score. Coach learner dashboard: first-draft vs rewrite average by week (main measure, confirmed scores only), mood by week in a separate grey chart, by scenario type, recurring traps with "caught on their own", entry list (corrected scores marked). Charts follow the dataviz skill (validated default blue/orange, 2px lines, ringed markers, hover tooltip, table view); a screenshot check found overlapping end labels and a clipped last date, both fixed. Sample data (`npm run sample`): 20 days of check-ins with a 5-day exam-week episode (reason study), 6 coached entries with first drafts 0 → 0 → 1 → 1 → 2 → 3 (one rewrite score corrected by the coach), 1 waiting entry for the live demo, sample relationship sleep → mood; all hand-written, no AI calls, dated relative to today. Tested: 51 unit tests; API checks of the consent gate, progress, dashboard, helpline on/off; a headless-browser walkthrough of signup → consent → home, Progress (with tooltip), Safety, coach queue and dashboard; a full demo run on a brand-new database (seed → sample → check-in → review → question → approve → rewrite → score → dashboard → crisis entry). **That run found a safety gap**: "I do not want to be alive anymore" passed the keyword list (it only knew "don't"/"dont"). Fixed by turning long forms (do not, cannot, can not, I am, …) into short forms on both sides before matching; 4 new tests. | | |
| Test set | Wrote the intent-check test set (section 16): 22 cases in `eval/intent-check/cases.json` (10 good; 12 bad: 3 give the answer, 3 comfort only, 4 drift, 2 point at a different trap), with thoughts deliberately different from the examples inside prompts 1 and 2 (a unit test checks this). `npm run eval:intent` runs the real Prompt 2 with the app's own flag rule, reports the intent check alone and the full app warning (plus the leak check), and resumes after a quota stop. Run on `gemini-3.5-flash-lite` (the default `gemini-flash-latest` was out of free quota, so the fallback answered; I made the runner record and report which model actually answered, after first labelling it wrongly): **12/12 bad caught, 1/10 good wrongly flagged** (G07: right reading, trap guessed as "other"). Limits: one run, one lighter model, small set, and I wrote both the cases and the Prompt 2 change, so the set may be easier for it than real coach questions. | | |
| Deploy fixes | From the owner's first live test: the Review screen ignored the highlight (triple-click selects into the next heading, a drag past the text, and phone long-press never fired a mouse event), so "Save" said "Select a line first". Fixed: click a sentence to highlight it; partial selections still work and are trimmed to the box they are mostly in; selection changes are also picked up on phones; clearer error text. Tested in a headless browser: click, triple-click, drag past the end, partial selection, phone tap and phone selection. Also from deploying: clearer SESSION_SECRET error and docs for a hand-made Render service. | | |
| UI redesign | The owner found the UI hard to follow and the copy too technical. Rebuilt every screen on one design system (`public/static/style.css`): a shared header with navigation and log out (`layout.js`), cards, step indicators on Review/Approve/Reflect, status pills ("Your turn", "With your coach", "Done"), empty states, mobile layout, and 11 hand-made SVG illustrations in `public/static/img/` (no external images). Rewrote all copy to direct the user: a login page that explains the idea in 3 steps; learner home with greeting, "Your turn" banner, emoji mood picker and private-note hint; Write with numbered prompts and "what happens next"; Reflect with waiting / answer / before-after states and gentle rewrite tips; Progress with friendly numbers only; coach Queue with counts and a 4-step routine; Review/Approve/Score with step-by-step guidance; dashboard that answers "Is their thinking getting clearer?" in a sentence. Summary sections and Approve warnings now read as plain sentences that say what to do. Checked every screen by screenshot; fixed what that showed (a style clash on number cards, cards misaligned in grids, chart text scaling with width, avatar text, a consent script syntax error, the Learners link). Added `docs/REQUIREMENTS-CHECK.md` against Problem 1. | | |
| Rounds | Owner asked for more than one exchange per thought and approved **up to 3 rounds**. Each round = one coach review (highlight + trap + notice) → AI question → blind intent check → approve → one learner rewrite. Round 2+ highlights a line in the learner's latest version; the question writer gets that version as the thought and the first version + earlier questions as background (data only, prompts unchanged). New "What next?" screen: ask one more (while under 3) or finish. Scores compare the first version with the final one; AI scores made before a follow-up round are dropped. Data: `round` on entries, reviews, questions, rewrites (unique per entry+round); indexes sync on start (drops the old one-per-entry indexes). Also: "X of Y" on every number, plain-language dashboard ("before / after your questions", "(you changed it)" instead of ✎), what the highlight is for explained on Review and shown as the "focus line" on Approve, summary with key-number chips and a pitching tip (tone only, never a trap). Found and fixed while testing: traps were double-counted across rounds (now one trap per thought, from round 1). Tested: 64 unit tests; a full 3-round thought via the API (old-text highlight refused, 4th round refused, stale scores dropped, no coach notes reach the learner); screenshots of every changed screen. | | |
| Owner feedback 2 | From the owner's handwritten notes after testing the live site: (1) **removed "Edit wording"**: the owner spotted that it let the coach type the learner's question, breaking "A's raw words never reach B"; replaced by "Ask the AI to change it" with 4 fixed requests (shorter, simpler, gentler, closer to their words), sent to the AI as part of the private note, with the previous version; the PUT edit route is gone. (2) **Thinking tools** instead of a free-text "note for the learner": 6 ready-made exercises (`src/constants/tools.js`), the coach may attach one; the learner sees only its title and text. (3) Clearer wording: queue numbers explained, "Do the two boxes say the same thing?" with an explanation of the blind check, "(you corrected the AI's score)", "+1.5 points higher than their first week (from 0 / 3 to 1.5 / 3)", average explained, score-screen grammar, neutral "What next?" guide (fixed text, not AI). (4) Lock/bulb emoji hints removed. (5) "Coaching so far" as a list. (6) Learner side: calmer waiting text with no round mechanics, "Follow-up question" badge, hints that allow a worry to be fair ("what is one thing you could do about it?"). Tested: API (bad tool refused, free edit 404, unknown reword refused, reword note reaches the AI, learner sees the tool but no coach notes) and screenshots. Then, with the owner's OK, **changed Prompt 3 (scorer)**: bothSides also = 1 when the learner honestly looks for evidence against, finds none and doesn't treat the worry as certain; balanced also = 1 when they accept it may be true and name a step; plus one example (a work case, not the test case). Real Gemini, 7 drafts: the owner's own case went from 1/3 to 3/3; the 4 earlier drafts unchanged (0, 3, 0 fake-positive, 1); 2 guard cases ("definitely angry, nothing I can do", "maybe, whatever") still 0 on both sides. | | |
| Speed + list fix | Owner reported a slow "Generate" and a broken "Coaching so far" list. Measured on the real Gemini: `gemini-flash-latest` was often overloaded and each call retried the same model twice with pauses before falling back (~22 s per call, 44 s for write + check); `gemini-flash-lite-latest` wrote a question in under 1 s. Changes: default model is now `gemini-flash-lite-latest`; no same-model retries (a busy model goes straight to another), and a busy model is skipped for 5 minutes; timeout 15 s. Writing and the meaning check are now two steps: the question shows at once (131 ms in the browser test after the AI reply) and the check runs while the coach reads; same-meaning and send are blocked until it finishes. List fix: the summary's row styles were leaking into the nested list (CSS now targets only the summary's own rows). 65 unit tests. | | |
| 5 | B: Reflect + rewrite | The full loop completes |
| 6 | Scoring + Score check | Scores are sensible and A can correct them |
| 7 | Check-in, episodes, weekly summary, coach summary | Summary is clean, with no identity |
| 8 | Dashboards, Safety screen, Consent, sample data | The full demo runs |

## 18. Out of scope (goes to "next steps" in the writeup)

- Private reflection chatbot (exists in Twin; kept out so it doesn't affect measurement)
- Prediction and clustering
- Steps tracking (better read automatically from a phone later)
- Admin role (an admin panel to vet and approve coaches), multiple coaches, location matching
- Notifications, mobile app, design polish
- Real user testing
- Comparing improvement by occupation (needs many learners)

## 19. Known limits (for the writeup)

1. Improvement can't be proven in a week, so the demo uses sample data.
2. Relationship discovery is weak with little data, so it's shown as sample output.
3. The coach must be trained. A wrong judgment means wrong coaching, even if intent is kept.
4. B is anonymous to A, so there's no personal relationship.
5. AI scoring can be wrong. The coach confirms every score.
6. The safety check is basic (keywords + one AI check), not clinical-grade.
7. 1 coach : 1 learner in the demo.

## 20. AI log (fill in after each phase)

| Phase | What Claude Code did | What I checked | What I changed or rejected |
|---|---|---|---|
| 1 | Built Mongoose models for all 13 collections in section 8; `scripts/seed.js` (coach A-1, learner B-104, 6 system traps; repeatable); session login for both roles with role-based redirect and route guards; learner-only signup (fixed occupation dropdowns, age 18+, alias B-105+, auto-assigned to the seeded coach, `role` never read from the request). No coach signup route. Tested with curl and a headless browser. | | |
| 2 | Built the Write screen (`/learner/write`) and `POST /api/entries`: thought + reasons required (max 2000 chars each), scenario type from the fixed list; `learnerId`, `coachId` and `status` ("waiting") are set by the server, never from the request. Learner home lists the learner's own entries with a friendly status ("safety_stop" shows as "Paused"). Tested with curl and a headless browser: validation, role guards, forged fields ignored, entry HTML shown as text, a second learner sees none of B-104's entries. Safety check: the owner chose to wire the keyword half in now rather than in Phase 8. `src/safety/` holds a draft keyword list (5 groups: suicide, self-harm, harm to others, danger/abuse, cannot cope) and `runSafetyCheck`, which runs on thought + reasons **before** the entry is saved, so a flagged entry is stored straight as `safety_stop` and the learner goes to a basic "coaching paused" page (no helpline number: Phase 8, must be verified). AI check not wired (Phase 4). 22 unit tests (`npm test`) cover flagged phrases, everyday stress that must pass ("this exam will kill me", "dead tired"), curly/missing apostrophes and spacing. | | |
| 3 | Built the coach Queue (`/coach`: waiting entries oldest first with alias, scenario type, waiting time and "review saved" marker; paused entries listed as "Paused for safety" with no text) and Review screen (`/coach/review/:id`: B's entry, select-to-highlight, trap dropdown with plain label + formal name and definition, "I want the learner to notice" line, optional private note, Save review). API in `src/routes/coach.js`: a coach only ever sees entries assigned to them; the queue never loads entry text; a paused entry returns no content; the highlighted text must be part of B's thought or reasons; one review per entry, editable until the question is sent. Summary is a placeholder (Phase 7); Generate question is Phase 4. Tested with curl and a headless browser, including a temporary second coach (removed afterwards) and a learner trying the coach routes. | | |
| 4 | Asked which LLM: Gemini, as in Twin. Ported Twin's Gemini REST client (`src/ai/gemini.js`, same env vars and model fallback, no embeddings). `src/ai/prompts.js` reads the 4 prompt files word for word: "## System prompt" + any Example(s) section form the system prompt; sections marked "(not part of the prompt)" are left out; placeholders are filled, and a missing one is an error. Generate runs Prompt 1 then Prompt 2 as a separate call that only gets the learner's thought + the question. Approve screen: question, warning badge, coach's notice vs AI's notice side by side, trap match, "Same meaning?" (required before sending), Edit (re-runs the intent check and resets "Same meaning?"), Regenerate (counts attempts), Approve (blocked if the review changed after the question was made). Added an app-side leak check (warns if the question names a trap or copies 5+ words from the notice/private note). Wired the AI half of the safety check (keyword OR AI = crisis; AI failure = crisis). Added `generatedAt` to questions and `updatedAt` to reviews (not in section 8) to detect out-of-date questions. Tested with 36 unit tests and end to end against a local fake Gemini server; Then ran against the real Gemini API: intent check flagged the "gives answer" and "comfort only" example questions from Prompt 1 and passed the good one, but **passed the "drifts" example** (it guessed the coach's trap from the learner's thought); AI safety check marked everyday stress (incl. "this exam will kill me") safe and "everyone would be happier if I just disappeared" crisis; full loop (entry → review → generate → approve) worked. Free-tier quota (20/day on gemini-flash-latest) ran out and the fail-safe paused a harmless entry, so the Gemini client now also falls back to another model on 429. **Prompt 2 changed with the owner's approval**: rules that the check judges the question's own words, and picks "other" for off-topic or too-general questions, plus 3 examples (different thought from the test cases). Result: 5/5 on a re-run incl. the missed drift question and an unseen variant; good questions still pass. Runs are in `docs/intent-check-phase4-runs.md`. | | |
