# Benefactor: coaching without a conversation

Submission for Problem 1 of the Wysa Technical Product Intern take-home. The brief: let a coach (A) help a learner (B) think more clearly, without A and B ever talking to each other directly, make sure A's meaning survives whatever sits in between, and show whether B's thinking actually improves.

Live demo: https://benefactor-56jr.onrender.com (the demo logins are shared separately; the free server sleeps, so the first load can take about 30 seconds).

## How it works

B writes down a worrying thought and why it feels true. A coach reads it, but only ever sees an alias like "B-104", an age, a broad occupation and a short summary built from B's check-ins. B's notes are never quoted to the coach.

The coach clicks the line where the thinking goes off track, picks the thinking trap (for example "Guessing what others think"), and writes one private sentence: what they want B to notice. An AI turns that into a single open question. A second AI call, which never sees the coach's notes, reads the question cold and says what it thinks the question is pointing at. The coach compares the two, and only sends the question if the meaning came through. The coach can ask the AI to reword it (shorter, simpler, gentler, closer to B's words) but can't type the question themselves, so their own words never reach B. They can also attach a ready-made thinking tool, such as "Facts or feelings?".

B answers by writing the thought again. If it's still stuck, the coach can ask one more question, up to three per thought. B never writes to the coach, only new versions of their own thought, so it stays coaching in rounds rather than a chat.

At the end, the AI scores B's first version and final version on three habits (noticing their own pattern, looking at both sides, ending with a fair view), and the coach confirms or corrects every score. The main measure of progress is B's first version over the weeks: if B starts catching traps before anyone asks, their thinking has changed, not just the rewrite.

Every learner text goes through a safety check first (a keyword list plus an AI check). If either flags a crisis, coaching stops on that entry and B sees where to get help; the coach only sees "Paused for safety".

## Architecture

The app has three parts. A context layer turns B's daily check-ins into a short summary for the coach. The coaching loop is where A and B take turns, with the AI in the middle. Measurement scores B's thinking and shows progress. Nothing talks to anything else except through these steps.

```
LEARNER (B)                      MIDDLE (app + AI)                         COACH (A)

daily check-in ───────────► daily → weekly summary → low-mood episodes
(mood, sleep, movement,             (plain rules, no AI)
 private note)                              │
                                            ▼
writes a thought ──► safety check ──► entry + 5-section summary ──────► reads it, clicks the line,
  + why it feels true  (keywords + AI)    (template, no AI, no quotes)      picks the trap, writes
                                                                           "I want B to notice ___"
                                     AI 1: question writer ◄───────────────┘
                                            │
                                     AI 2: intent check (never sees A's input)
                                            │
                                     both "notice" lines side by side ───► same meaning? send
                                                                           (or ask the AI to reword)
reads the question, ◄───────────── approved question only
writes the thought again ──► safety check ─────────────────────────────► one more question
                                                                          (max 3) or finish
                                     AI 3: scorer (first + final version) ──► confirms or corrects
                                            │                                every score
sees "traps caught on   ◄────────── progress views ──────────────────────► full dashboard
your own", never scores
```

**1. Context layer.** B checks in each day with mood, sleep, movement and an optional note. Plain rules (no AI) build a daily summary, a weekly summary with the change against last week, a low-mood episode when mood stays at 2 or below for three days in a row, and links between sleep or movement and mood (a correlation over the last four weeks, only reported with at least a week of data and a clear pattern, and always with a confidence level). An episode gently prompts B to write the worry down. This is the same idea as my Behavioural Twin project, cut down to what a coach actually needs.

**2. The coach's summary.** When B writes a thought, the app saves a one-screen snapshot for A: why now (the episode), this week vs last, a link found (worked out from their own check-ins), a basic profile, and coaching so far. It's built from templates. Notes are described ("exam stress mentioned 3 times"), never quoted, and it never suggests a trap, so the coaching stays A's own judgment. Because it's saved, I always know exactly what A saw.

**3. The coaching loop.** A tags the trap and writes one private line: what they want B to notice. The question writer turns that into an open question. The intent check then reads only B's thought and the question, never A's tag or notes, and writes its own "this question wants B to notice…". A compares the two lines and sends only if they match. The app also warns if the question names the trap or copies A's private words. A can ask the AI to reword but can't type the question, so A's words never reach B. B replies only by rewriting their own thought, so it never becomes a chat. The test I used: if you took the AI away, would A and B be having a conversation? Here they wouldn't.

**4. Measurement.** The scorer marks B's first and final versions on three habits: noticing their own pattern, looking at both sides, and ending with a fair view. A confirms or corrects every score, and the AI's own marks are kept so its accuracy can be checked later. The main measure is B's *first* version over the weeks, before any coaching. A sees the full numbers. B only sees "traps caught on your own".

**Safety sits in front of everything.** Every thought and every rewrite goes through the keyword list and the AI check first. If either one flags a crisis, coaching stops on that entry. If the AI check can't run (for example, Google's servers are busy), nothing is saved and B is asked to try again: no text reaches the coach unchecked.

**Who sees what**

| | B sees | A sees | Never shared |
|---|---|---|---|
| Identity | that a trained coach reads their entries | alias, age, broad occupation | name, email, photo, location |
| Check-ins | own charts and one insight | summary numbers, note themes | the note text itself |
| Coaching | the approved question, an optional thinking tool | B's thought and rewrites | A's trap tag, notice line and private note |
| Scores | "traps caught on your own" | every score | – |

### How the design changed

My first draft was mostly my Twin project again: daily tracking, clustering, prediction, a general chatbot, and a full PDF of B's data for the coach. When I checked it against the brief, most of that didn't answer any of the four questions. So I kept the coaching loop at the centre and the Twin parts only as context. Other changes, from design to build:

| Designed | Built | Why |
|---|---|---|
| Full Twin tracking, including steps, clustering and prediction | Mood, sleep, movement and a note. Episodes, the weekly comparison and relationship discovery (sleep or movement → mood) are built from real check-ins; the rest is cut | Steps mean typing a number B doesn't know; the rest didn't help the coaching |
| A private self-analysis chatbot for B | Dropped | It would mix with coaching, and I couldn't tell which one helped B |
| A PDF for the coach | A one-screen summary, saved per entry | Same five sections, quicker to read, and I can see what A saw |
| "Other" trap skips the intent check | The "notice" line is always written, so the check always runs | Real thoughts don't always fit five traps |
| A approves or edits the question | Approve or ask for a reword; no typing | Typed edits turned into A talking straight to B |
| One round of 1–2 questions | Up to three rounds per thought | One question often wasn't enough; three keeps it from becoming a chat |
| The intent check sees only the question | It sees B's thought plus the question (still nothing from A), and judges only what the question itself says | Without the thought, questions made no sense; with it, the check was reading the thought into off-topic questions |
| The coach spot-checks scores | The coach confirms every score | With one learner it's one click each |
| Write the question and check it in one step | The question shows straight away; the check runs while A reads it | Waiting for both felt slow |
| An admin approves coaches | Coaches are added by a seed script | Keeps the "trained coach" assumption without building an admin panel |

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
- `docs/`: a step-by-step walkthrough with screenshots ([MANUAL.md](docs/MANUAL.md)), the deploy guide, and a point-by-point check against the brief

Stack: Node, Express, MongoDB with Mongoose, server sessions, and Google Gemini over REST, the same setup as my earlier Behavioural Twin project.

## The AI parts, and how I tested them

There are four prompts, all in `/prompts`, loaded word for word: a question writer, an intent check, a scorer and a safety check. Two were changed after testing on the real model, both noted at the top of the file:

- The intent check let an off-topic question through ("What else is going on in your life?") by reading the learner's thought into it. I added a rule to judge only what the question itself says.
- The scorer took a point off learners whose worry was honestly true (for example "last time she did get angry about this"). It now credits a worry that is weighed fairly, with a plan, while still scoring "whatever" or "definitely" as 0.

Results on the default model (`gemini-flash-lite-latest`):

- **Intent check** (22 hand-written cases): caught 12 of 12 bad questions (ones that give the answer, only comfort, drift off topic, or point at the wrong trap) and wrongly flagged 1 of 10 good ones. See `eval/intent-check/`.
- **Scorer** (12 drafts): 10 of 12 scored exactly as expected on the latest run. One (S08) is the same judgment call as before; the other (S12) is borderline, and scored as expected in 3 of 4 repeat runs. See `eval/scorer/`.

These sets are small and I wrote them myself, so they're a sanity check rather than proof. The intent check was also run on `gemini-3.5-flash-lite`, the model I used while fixing its prompt; that report is kept as a comparison between the two models.
