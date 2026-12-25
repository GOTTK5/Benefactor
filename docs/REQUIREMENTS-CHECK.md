# Does it answer the brief? (Problem 1: Coaching without a conversation)

> Build a multi-user platform where User A coaches User B to sharpen how B thinks. The catch is that
> A and B never talk to each other directly.

Each question from the brief, what the build does about it, and where to see it. Gaps are listed at the end.

## 1. What does A see and do?
A is a trained peer coach. Coach accounts are made by the team (`npm run seed`); there's no coach sign-up.

| A does | Screen |
|---|---|
| Sees what needs them, oldest first: thoughts waiting for a question, rewrites to score, entries paused for safety (without their content) | **Queue** (`/coach`) |
| Reads B's thought and reasons, **clicks the line** where the thinking goes off track, picks the **thinking trap**, and writes one private line: **"what I want them to notice"** (plus an optional private note) | **Review** (`/coach/review/:id`) |
| Sees context without identity: why now (low-mood streak), this week vs last, a link found in their data, profile (age band, occupation group, topic), and coaching so far. Never a name, email or quoted note, and never a suggested trap | Review: **"What's going on for B-104"** |
| Checks the AI's question: their notice line next to an independent AI reading of the question, a trap comparison, warnings, and "Do these mean the same thing?" Then **sends it, asks the AI to reword it (shorter, simpler, gentler, closer to their words) or writes a new one**. There is no free-text editing | **Approve** (`/coach/approve/:id`) |
| After B rewrites, reads how their thinking moved and decides: **ask one more question** (highlight a line in B's latest version; up to 3 rounds) or **finish** | **What next?** (`/coach/next/:id`) |
| Confirms or corrects the AI's marks on three thinking habits, for the first version and the final version | **Score check** (`/coach/score/:id`) |
| Sees whether B's thinking is getting clearer: first-version score by week (main measure), the rewrite for comparison, mood alongside, results by topic, recurring traps and "caught on their own" | **Learner dashboard** (`/coach/learner/:id`) |

## 2. What does B experience?
| B does | Screen |
|---|---|
| Signs up (email, age 18+, occupation from fixed lists), reads a plain consent page | **Login**, **Consent** |
| Checks in daily (mood, sleep, movement, a private note). If mood is low 3+ days in a row, B is gently invited to write it down | **Home** |
| Writes the worrying thought, why it feels true, and the topic | **Write** |
| Receives **one open question at a time**, never advice and never a chat, and writes the thought again. The coach may follow up with **up to 3 rounds** per thought; B sees each round and how their thinking moved | **Reflect** (`/learner/entry/:id`) |
| Sees friendly progress: "You caught 2 thinking traps on your own this week", one careful insight from their own check-ins, mood and sleep charts. **Never a score** | **Your progress** |
| If anything they write suggests a crisis, coaching on it stops and they get help information | **Get help now** (Safety screen) |

## 3. What sits between them?
Nothing in the product lets A and B exchange messages. Everything between them is an **async artefact** or an **AI step that A controls**:

1. **Structured artefacts, not messages.** B's entry → A's review (highlight + trap + notice line + note) → one approved question → B's rewrite → scores. Each is a separate record (`entries`, `coachReviews`, `questions`, `rewrites`, `scores`).
2. **AI layer, 4 hand-written prompts** (`/prompts`, read word for word by `src/ai/prompts.js`):
   - **Question writer** turns A's private intent into 1–2 open questions in B's own words. It must not give the answer, name the trap, or copy A's words.
   - **Intent check** is a separate call that sees only B's thought and the question, never A's notes. It says which trap the question points at and what it wants B to notice.
   - **Scorer** marks a draft on three habits (notices own pattern, looks at both sides, ends balanced).
   - **Safety check** runs together with a keyword list on every entry and rewrite, before anything else. If either flags it, the entry is paused. If the AI check can't run, nothing is saved and B is asked to try again.
3. **A summary instead of raw data.** A sees the 5-section summary built from templates (no AI). B's notes are only counted by theme.

The "remove the AI" test from the spec still holds: B can never write *to* A, only new versions of their own thought; A can only send an approved, checked question; and a thought has at most 3 rounds. That is coaching in rounds, not a conversation.

## 4. How is A's intent kept intact without a direct channel?
- **A states the intent explicitly**: highlighted line + trap + one "what I want them to notice" line. The question is written from these, not guessed.
- **Blind round trip**: a second AI call, which never sees A's notes, reads the question cold and says what it points at. A compares that with their own line side by side and answers **"Same meaning?"**. The answer is saved (`coachSaysNoticeMatches`).
- **Automatic warnings** (badge on the Approve screen): the check guessed a different trap, the question gives the answer, it's comfort only, it names the trap, or it copies 5+ words of A's private notes.
- **A always has the last word, without typing the question**: send it, ask the AI to reword it (shorter, simpler words, gentler, closer to what B wrote), or have it write a new one. Every version is checked again. An out-of-date question (review changed afterwards) can't be sent.
- **A can add a thinking tool** (e.g. "Facts or feelings?", "If it's true, what's one small step?"). These are ready-made exercises written into the app, so A's own words still never reach B.
- **Measured**: a 22-case test set (`eval/intent-check/`) with deliberately bad questions. Latest run on the default model (`gemini-flash-lite-latest`): **12 of 12 bad questions caught, 1 of 10 good questions wrongly flagged**. One prompt weakness (off-topic questions slipping through) was found on the real model and fixed. A 12-draft scorer set (`eval/scorer/`) scores 11 of 12 exactly as expected.

## 5. How do you know B's thinking has actually improved?
- **Main measure: B's first version over weeks**, scored before any coaching on three habits (0–3). If B starts naming their own pattern, weighing both sides and ending balanced *before* being asked, the thinking has changed, not just the rewrite.
- **Per thought:** first version vs final version shows what your questions did.
- **Rounds needed:** how many questions a thought needed (of up to 3). Needing fewer over time means B gets there sooner on their own.
- **Like with like:** results by topic (study vs work vs relationships…), since some topics are harder.
- **Caught on their own:** first versions where B already noticed the pattern, labelled with the trap A had tagged. This is what B sees, as encouragement, never as a score.
- **Intent, measured:** the coach's "same meaning?" answers are saved with the AI check's verdict and counted on the dashboard (kept on the first try, versions rejected, coach vs AI agreement). A "no" blocks sending.
- **Human in the loop:** the AI scores, and the coach confirms or corrects every score. Corrections are stored next to the AI's marks, so the AI's accuracy can be measured.
- **Mood is shown alongside, never as the measure**, because feeling better isn't the same as thinking more clearly.

## Gaps and honest limits
| Gap | Why / what would fix it |
|---|---|
| **One coach** in the demo. Many learners can sign up, but all are assigned to the seeded coach | Spec choice (1:1 demo). Next: coach assignment and an admin who vets coaches |
| **Improvement over weeks is shown on sample data** | Can't be proven in a few days. The sample data is labelled; real use needs weeks of entries |
| **Rounds add back-and-forth** | Capped at 3 per thought; B never addresses A; every question is AI-worded and intent-checked. Still, it is the closest the product comes to a dialogue, so the cap matters |
| **No free-text editing** | Removed on purpose: it let the coach's own words reach B, which breaks the brief. Rewording now goes through the AI with fixed requests. The trade-off: a coach can't fix one small word themselves |
| **Scoring a fair worry** | Fixed with the owner's approval: the scorer now also credits a worry that is honestly weighed (looked for the other side, found none, not treated as certain) and a final view that accepts it may be true with a step to take. Checked on 7 drafts with the real Gemini, including guard cases that must still score 0. It is still an AI judgment, and the coach confirms every score |
| **Scorer validated on a handful of drafts**; intent check on 22 cases written by the builder, on a lighter model | A bigger, independently written test set, and comparing coach corrections with AI marks over time |
| **Coach judgment can be wrong** (e.g. the wrong trap), and then the coaching is wrong even if intent survives | Coach training; the trap-mismatch warning helps but can't judge the coach |
| **Safety check is basic** (keywords + one AI call), not clinical-grade; the helpline must still be filled in from an official source | Documented in the spec and `docs/DEPLOY.md` |
| **Relationship discovery** rests on a few weeks of data | Built from real check-ins, but a correlation over 7–28 days is weak evidence, so every link shows its confidence and number of days |
