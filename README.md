# Coaching Without a Conversation

Wysa take-home, Problem 1. See `SPEC.md`. The project is built one phase at a time.

**Status: all 8 phases are done.** Phases 4–6 are tested against both a fake Gemini server and the real Gemini API. Phase 1: data model, seed script, login for both roles, learner signup. Phase 2: the learner writes an entry (thought, reasons, scenario type) and sees their entries with a status. A keyword safety check runs before every entry is saved (the AI half comes in Phase 4). Phase 3: the coach's Queue and Review screens. The coach highlights a line, picks a trap, writes the notice line and an optional private note, and saves the review. Phase 4: the AI writes 1–2 questions (Prompt 1), a separate call checks the intent (Prompt 2), and the coach approves, edits or regenerates on the Approve screen. The AI safety check (Prompt 4) now runs next to the keyword list; if the AI fails, the entry is paused (fail safe). Phase 5: the learner opens an entry (Reflect screen), sees only the approved question, and writes one rewrite; the rewrite passes the safety check first. The loop now runs from entry to rewrite. Phase 6: the AI scores the first draft and the rewrite (Prompt 3, 3 checks of 0/1, a reason each); the coach confirms or corrects every check on the Score check screen. The AI's own marks are kept next to any correction. Phase 7: daily check-in (mood 1–5, sleep, exercise, private note), daily and weekly summaries, low-mood episodes (mood ≤ 2 for 3+ days in a row, configurable) with an episode banner, and the 5-section coach summary on the Review screen (plain templates, no AI; saved as a snapshot per entry). Phase 8: Consent screen (learners, first time), Safety screen with a helpline from settings, learner Progress (mood/sleep charts, one insight, traps caught on their own; never scores), coach learner dashboard (first-draft score by week, mood alongside, by scenario, recurring traps), and sample data for B-104.

## Stack
Node 18+ · Express 5 · MongoDB via Mongoose 9 · server sessions stored in MongoDB (`connect-mongo`) · bcrypt passwords · plain HTML/JS pages · Google Gemini over REST, same client as the Twin project (`GEMINI_API_KEY`, `GEMINI_MODEL`, default `gemini-flash-latest`).

## Real Gemini
Set `GEMINI_API_KEY` in `.env`. Without it, question generation shows an error, and every new entry is
paused for safety, because the AI safety check fails safe (prompts/4_safety_check.md).

Free-tier keys have small per-model daily limits (e.g. 20 requests/day for `gemini-flash-latest`).
When a model is out of quota, the app switches to another model (lighter ones first) and logs which one.
Each learner entry uses 1 call, and each Generate/Regenerate/Edit uses 1–2 more.

In a cloud container that routes traffic through a proxy, start Node with `NODE_USE_ENV_PROXY=1`
(Node's built-in fetch ignores HTTPS_PROXY otherwise). On your own machine this isn't needed.

## Run
```bash
npm install
cp .env.example .env        # then edit SESSION_SECRET and the seed passwords
npm run seed                # coach A-1, learner B-104, 6 system traps (safe to rerun)
npm start                   # http://localhost:3000
npm run sample              # demo data for B-104 (3 weeks, dated relative to today; rebuilds B-104's data)
npm test                    # unit tests (no database or API key needed)
```

## Does it answer the brief?
**[docs/REQUIREMENTS-CHECK.md](docs/REQUIREMENTS-CHECK.md)** maps each question in Problem 1 to the screens and
features that answer it, with the honest gaps.

## Deploy
Render (app) + MongoDB Atlas (database), both free, same as Twin: `render.yaml` sets up the service, and
**[docs/DEPLOY.md](docs/DEPLOY.md)** has every step, including putting the demo data in Atlas and the
helpline. Health check: `/api/health`.

## Demo walkthrough
After `npm run seed` and `npm run sample` (demo logins and passwords are in `.env.example`):

1. **Learner (B-104):** log in → Home shows today's check-in (do it) and the entry list. "Your progress" shows
   traps caught on their own, one insight and the mood/sleep charts. No scores are ever shown to the learner.
2. **Coach:** log in → Queue shows one new entry from B-104 (the friend who didn't reply). Open it: the entry
   and the 5-section summary. Highlight "She must be angry with me.", pick "Guessing what others think", write the
   notice line → **Save and generate question** (needs `GEMINI_API_KEY`).
3. **Approve:** compare your notice line with the AI's reading, answer "Same meaning?", approve.
4. **Learner:** open the entry → read the question → write the new version.
5. **Coach:** Queue → "They rewrote it: what next?" → read how it moved → **Ask one more question** (round 2,
   highlight a line in their new version) or **Finish and check the scores**. Up to 3 rounds per thought.
6. **Scores:** the AI marks the first version and the final version → confirm or correct.
7. **Coach:** Learners → B-104 → scores before your questions rising over the weeks, fewer rounds needed, mood alongside.
8. **Safety:** as the learner, write an entry with a crisis phrase (e.g. "I don't want to be alive") → the Safety
   screen; the coach sees only "Paused for safety". A new learner who signs up sees the Consent screen first.

The sample entries, questions, rewrites and scores are hand-written (score reasons start with "Sample:"),
not AI output. The "sleep → mood" link is sample output (`isSample: true`).

## Intent-check test set (SPEC section 16)
`eval/intent-check/cases.json` holds 22 hand-written cases: 10 good questions and 12 deliberately bad ones
(3 give the answer, 3 comfort only, 4 drift off target, 2 point at a different trap than the coach chose).
`npm run eval:intent` runs the real intent check (Prompt 2) on each and writes
`eval/intent-check/REPORT-<model>.md`: bad questions caught, good questions wrongly flagged, and every case with the
AI's reading next to the coach's notice line. It resumes where it stopped if the free-tier quota runs out
(`-- --fresh` starts over).

Latest run (`gemini-3.5-flash-lite`): **12 of 12 bad questions caught; 1 of 10 good questions wrongly flagged**
(G07: the AI read the question exactly as the coach meant it, but guessed the trap as "other").

## Before a real demo: the helpline
The Safety screen shows a helpline **only** from `HELPLINE_NAME`, `HELPLINE_PHONE` (and optionally `HELPLINE_URL`)
in `.env`. Fill them in from an official source page and record that page in `HELPLINE_SOURCE_URL`.
Until then the screen tells the learner to call their local emergency number and says a helpline is not set up.
You need a running MongoDB at `MONGODB_URI`. The default is `mongodb://127.0.0.1:27017/coaching`.

## Layout
- `src/models/`: all 13 collections from SPEC section 8
- `src/constants/`: occupation lists (7a), trap list (7), enums
- `src/routes/auth.js`: `POST /api/auth/login`, `/signup` (learners only), `/logout`, `GET /me`, `GET /meta/occupations`
- `src/routes/entries.js`: `POST /api/entries`, `GET /api/entries/mine`, `GET /api/entries/:id`, `POST /api/entries/:id/rewrite` (learners only, own entries only)
- `src/routes/coach.js`: `GET /api/coach/queue`, `/traps`, `/entries/:id`, `PUT /api/coach/entries/:id/review`, question routes, `POST|GET|PUT /api/coach/entries/:id/scores` (coaches only, own entries only)
- `src/ai/gemini.js`: Gemini client (from Twin); `src/ai/prompts.js`: reads `/prompts/*.md` word for word; `src/ai/tasks.js`: the AI calls + reply checks; `src/ai/leakCheck.js`: warns if a question names a trap or copies 5+ words from the coach
- `src/routes/progress.js`: learner Progress (`GET /api/progress`); `src/routes/dashboard.js`: coach learner dashboard (`GET /api/coach/learners`, `/:id`)
- `scripts/sample-data.js`: `npm run sample`; `scripts/eval-intent-check.js`: `npm run eval:intent`
- `public/static/chart.js`: small SVG line chart (hover tooltip + table view)
- `src/routes/checkins.js`: `GET /api/checkins/today`, `POST /api/checkins`, `PUT /api/checkins/episodes/:id/reason` (learners only)
- `src/processing/`: check-in pipeline (daily → episodes → weekly) and note themes; `src/summary/coachSummary.js`: the 5 sections
- `src/safety/keywords.js`: **draft** crisis keyword list (needs owner review); `src/safety/check.js`: the check
- `tests/safety.test.js`: `npm test`
- `src/middleware/auth.js`: `requireRole('coach' | 'learner')`
- `scripts/seed.js`: the only way to create a coach
- `public/`: login and signup page, learner home with entry list, Write page, Reflect page, coach Queue, Review, Approve and Score check pages
- `prompts/`: the 4 hand-written prompts (not used until Phase 4)
