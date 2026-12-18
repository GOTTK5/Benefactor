# Benefactor: coaching without a conversation

This is my submission for Problem 1 of the Wysa Technical Product Intern take-home. The brief: let a coach (A) help a learner (B) think more clearly, without A and B ever talking to each other direclty, make sure A's meaning survives whatever sits in between, and show whether B's thinking actually improves.

Live demo: https://benefactor-56jr.onrender.com (the demo logins are shared separately; the free server sleeps, so the first load can take about 30 seconds).

## How it works

B writes down a worrying thought and why it feels true. A coach reads it, but only ever sees an alias like "B-104", an age, a broad occupation and a short summary built from B's check-ins. B's notes are never quoted to the coach.

The coach clicks the line where the thinking goes off track, picks the thinking trap (for example "Guessing what others think"), and writes one private sentence: what they want B to notice. An AI turns that into a single open question. A second AI call, which never sees the coach's notes, reads the question cold and says what it thinks the question is pointing at. The coach compares the two, and only sends the question if the meaning came through. The coach can ask the AI to reword it (shorter, simpler, gentler, closer to B's words) but can't type the question themselves, so their own words never reach B. They can also attach a ready-made thinking tool, such as "Facts or feelings?".

B answers by writing the thought again. If it's still stuck, the coach can ask one more question, up to three per thought. B never writes to the coach, only new versions of their own thought, so it stays coaching in rounds rather than a chat.

At the end, the AI scores B's first version and final version on three habits (noticing their own pattern, looking at both sides, ending with a fair view), and the coach confirms or corrects every score. The main measure of progress is B's first version over the weeks: if B starts catching traps before anyone asks, their thinking has changed, not just the rewrite.

Every learner text goes through a safety check first (a keyword list plus an AI check). If either flags a crisis, coaching stops on that entry and B sees where to get help; the coach only sees "Paused for safety".

## Run it locally

You need Node 22 and MongoDB (local, or a free Atlas cluster).

```bash
npm install
cp .env.example .env        # add SESSION_SECRET and GEMINI_API_KEY
npm run seed                # creates the coach (A-1), learner B-104 and the trap list
npm run sample              # three weeks of demo data for B-104, dated from today
npm start                   # http://localhost:3000
```

The demo logins and passwords for a local setup are in `.env.example`. For a deployed copy, the seed script makes you pick your own passwords. Deploying to Render with Atlas is written up step by step in [docs/DEPLOY.md](docs/DEPLOY.md).

Other commands:

```bash
npm test                    # unit tests (no database or API key needed)
npm run eval:intent         # intent-check test set against the real model
npm run eval:scorer         # scorer test set against the real model
```

## What's where

- `src/routes/`: the API (auth, learner entries and check-ins, coach queue/review/question/scores, dashboards)
- `src/ai/`: the Gemini client, the prompt loader, the four AI tasks and the leak check
- `src/coaching/rounds.js`: the rules for up to three rounds per thought
- `src/summary/`: the coach's summary (built from templates, no AI)
- `src/safety/`: the keyword list and the safety check
- `prompts/`: the four prompts, written by hand
- `public/`: the pages (plain HTML, CSS and JavaScript)
- `eval/`: the two test sets and their results
- `docs/`: deploy guide and a point-by-point check against the brief

Stack: Node, Express, MongoDB with Mongoose, server sessions, and Google Gemini over REST, the same setup as my earlier Behavioural Twin project.

## The AI parts, and how I tested them

There are four prompts, all in `/prompts`, loaded word for word: a question writer, an intent check, a scorer and a safety check. Two were changed after testing on the real model, both noted at the top of the file:

- The intent check let an off-topic question through ("What else is going on in your life?") by reading the learner's thought into it. I added a rule to judge only what the question itself says.
- The scorer took a point off learners whose worry was honestly true (for example "last time she did get angry about this"). It now credits a worry that is weighed fairly, with a plan, while still scoring "whatever" or "definitely" as 0.

Results on the default model (`gemini-flash-lite-latest`):

- **Intent check** (22 hand-written cases): caught 12 of 12 bad questions (ones that give the answer, only comfort, drift off topic, or point at the wrong trap) and wrongly flagged 1 of 10 good ones. See `eval/intent-check/`.
- **Scorer** (12 drafts): 11 of 12 scored exactly as expected. The one disagreement is a judgment call explained in the report. See `eval/scorer/`.

These sets are small and I wrote them myself, so they're a sanity check rather than proof.

## What I'd do next

The honest gaps are listed in [docs/REQUIREMENTS-CHECK.md](docs/REQUIREMENTS-CHECK.md). In short: the demo has one coach; the weeks of improvement come from sample data; the safety check is basic and the helpline has to be filled in from an official source before real use; and the test sets should be bigger and written by someone other than me. With more time I'd add coach assignment and vetting, real relationship discovery from check-in data, and compare progress across learners.
