# Coaching Without a Conversation

Wysa take-home, Problem 1. See `SPEC.md`. The project is built one phase at a time.

**Status: Phases 1–2 are done.** Phase 1: data model, seed script, login for both roles, learner signup. Phase 2: the learner writes an entry (thought, reasons, scenario type) and sees their entries with a status.

## Stack
Node 18+ · Express 5 · MongoDB via Mongoose 9 · server sessions stored in MongoDB (`connect-mongo`) · bcrypt passwords · plain HTML/JS pages.

## Run
```bash
npm install
cp .env.example .env        # then edit SESSION_SECRET and the seed passwords
npm run seed                # coach A-1, learner B-104, 6 system traps (safe to rerun)
npm start                   # http://localhost:3000
```
You need a running MongoDB at `MONGODB_URI`. The default is `mongodb://127.0.0.1:27017/coaching`.

## Layout
- `src/models/`: all 13 collections from SPEC section 8
- `src/constants/`: occupation lists (7a), trap list (7), enums
- `src/routes/auth.js`: `POST /api/auth/login`, `/signup` (learners only), `/logout`, `GET /me`, `GET /meta/occupations`
- `src/routes/entries.js`: `POST /api/entries`, `GET /api/entries/mine` (learners only)
- `src/middleware/auth.js`: `requireRole('coach' | 'learner')`
- `scripts/seed.js`: the only way to create a coach
- `public/`: login and signup page, learner home with entry list, Write page, placeholder coach home
- `prompts/`: the 4 hand-written prompts (not used until Phase 4)
