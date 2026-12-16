# Coaching Without a Conversation

Wysa take-home, Problem 1. See `SPEC.md`. The project is built one phase at a time.

**Status: Phases 1–7 are done.** Phases 4–6 are tested against both a fake Gemini server and the real Gemini API. Phase 1: data model, seed script, login for both roles, learner signup. Phase 2: the learner writes an entry (thought, reasons, scenario type) and sees their entries with a status. A keyword safety check runs before every entry is saved (the AI half comes in Phase 4). Phase 3: the coach's Queue and Review screens. The coach highlights a line, picks a trap, writes the notice line and an optional private note, and saves the review. Phase 4: the AI writes 1–2 questions (Prompt 1), a separate call checks the intent (Prompt 2), and the coach approves, edits or regenerates on the Approve screen. The AI safety check (Prompt 4) now runs next to the keyword list; if the AI fails, the entry is paused (fail safe). Phase 5: the learner opens an entry (Reflect screen), sees only the approved question, and writes one rewrite; the rewrite passes the safety check first. The loop now runs from entry to rewrite. Phase 6: the AI scores the first draft and the rewrite (Prompt 3, 3 checks of 0/1, a reason each); the coach confirms or corrects every check on the Score check screen. The AI's own marks are kept next to any correction. Phase 7: daily check-in (mood 1–5, sleep, exercise, private note), daily and weekly summaries, low-mood episodes (mood ≤ 2 for 3+ days in a row, configurable) with an episode banner, and the 5-section coach summary on the Review screen (plain templates, no AI; saved as a snapshot per entry).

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
npm test                    # safety + AI prompt tests (no database or API key needed)
```
You need a running MongoDB at `MONGODB_URI`. The default is `mongodb://127.0.0.1:27017/coaching`.

## Layout
- `src/models/`: all 13 collections from SPEC section 8
- `src/constants/`: occupation lists (7a), trap list (7), enums
- `src/routes/auth.js`: `POST /api/auth/login`, `/signup` (learners only), `/logout`, `GET /me`, `GET /meta/occupations`
- `src/routes/entries.js`: `POST /api/entries`, `GET /api/entries/mine`, `GET /api/entries/:id`, `POST /api/entries/:id/rewrite` (learners only, own entries only)
- `src/routes/coach.js`: `GET /api/coach/queue`, `/traps`, `/entries/:id`, `PUT /api/coach/entries/:id/review`, question routes, `POST|GET|PUT /api/coach/entries/:id/scores` (coaches only, own entries only)
- `src/ai/gemini.js`: Gemini client (from Twin); `src/ai/prompts.js`: reads `/prompts/*.md` word for word; `src/ai/tasks.js`: the AI calls + reply checks; `src/ai/leakCheck.js`: warns if a question names a trap or copies 5+ words from the coach
- `src/routes/checkins.js`: `GET /api/checkins/today`, `POST /api/checkins`, `PUT /api/checkins/episodes/:id/reason` (learners only)
- `src/processing/`: check-in pipeline (daily → episodes → weekly) and note themes; `src/summary/coachSummary.js`: the 5 sections
- `src/safety/keywords.js`: **draft** crisis keyword list (needs owner review); `src/safety/check.js`: the check
- `tests/safety.test.js`: `npm test`
- `src/middleware/auth.js`: `requireRole('coach' | 'learner')`
- `scripts/seed.js`: the only way to create a coach
- `public/`: login and signup page, learner home with entry list, Write page, Reflect page, coach Queue, Review, Approve and Score check pages
- `prompts/`: the 4 hand-written prompts (not used until Phase 4)
