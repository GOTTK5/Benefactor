# How to use Benefactor: a step-by-step walkthrough

This walks through one complete thought, from the learner writing it to the coach confirming the scores, with a screenshot of every screen. Follow it in order and you'll have tested the whole app. It takes about 15 minutes.

The screenshots come from a real run on the real AI model. The AI words its questions a little differently each time, so yours won't match word for word; what matters is the flow and the checks.

## Before you start

- **Open the app:** https://benefactor-56jr.onrender.com (on a local copy, http://localhost:3000). The free server sleeps, so the first load can take about 30 seconds.
- **Two logins:** the coach (A-1) and the demo learner (B-104). The logins are shared with the submission. Running locally, they're in `.env.example`.
- **Use two browser windows** to switch roles quickly: a normal one for the learner and a private/incognito one for the coach. Or log out and back in.
- **Demo data:** B-104 already has three weeks of check-ins and six coached thoughts, so the charts and dashboards have something to show. One thought ("My friend did not reply…") is already waiting for the coach.

---

## Part 1: The learner writes a thought

### 1. Log in

![Login page](manual/01-login.jpg)

The left side explains the idea in three steps. The right side has **Log in** and **Create account**. There's no coach sign-up: coaches are added by the team.

**Do:** log in as the learner (B-104).

### 2. (Optional) A new learner signs up

![Sign up](manual/02-signup.jpg)

**Create account** asks for email, password, age (18+) and a broad occupation from fixed lists, never a company or city. This is all the coach will ever learn about the learner, apart from an alias like "B-105".

![Consent](manual/03-consent.jpg)

A new learner then sees the consent page: a trained coach will read their thoughts, the coach never learns who they are, and their notes stay private. Coaching only starts once they tick "I agree".

**Check:** try to continue without ticking the box. It shouldn't let you.

### 3. Home and the daily check-in

![Learner home](manual/04-learner-home.jpg)

On the left, **Your thoughts** lists everything B-104 has written and where each one is ("Waiting for your coach", "Your coach sent a question", "With your coach", "Done"). On the right is **Today's check-in**: mood, sleep, whether they moved, and an optional private note.

**Do:** pick a mood (say "Low"), type `5.5` hours of sleep, add a note like `Class presentation today.`, and save.

**Check:** the note says "Private: your coach never reads your notes". The coach only ever sees note *themes*, never the text. If mood stays low (2 or under) for 3 days in a row, a gentle banner appears here asking if they want to write about it.

### 4. Write a thought

![Write a thought](manual/05-write.jpg)

**Do:** click **Write a thought** and enter:

- **What's the thought?** `I messed up my class presentation today. I'm useless at this course.`
- **Why does it feel true?** `I forgot a slide and my professor looked annoyed. Everyone else's presentation went smoothly.`
- **Topic:** Study

Then send it.

![Sent](manual/06-learner-sent.jpg)

**Check:** before it's saved, the thought goes through the safety check. It's back on Home marked "With your coach". The learner can't message the coach; they can only wait for a question.

---

## Part 2: The coach writes a question

### 5. The coach's queue

![Coach queue](manual/07-coach-queue.jpg)

**Do:** log in as the coach.

The numbers at the top say what needs the coach: new thoughts, learners who answered, the longest wait, and thoughts stopped for safety (hidden from the coach). On the right, "How each thought works" lists the five steps.

**Do:** click **Review** on the Study thought.

### 6. Review: highlight, trap, notice line

![Review](manual/08-coach-review.jpg)

The left side is the learner's thought. The right side, **What's going on for B-104**, is the summary built from their check-ins: key numbers, a tip on how to pitch the question, why now, this week vs last, a link found, a basic profile, and the traps tagged before. It never suggests which trap this is, and it never quotes their notes.

**Do:**

1. **Click the sentence** `I'm useless at this course.` It turns yellow and the question will focus on it.
2. **Trap:** "One bad event means everything (overgeneralising)". The definition appears under it.
3. **What do you want them to notice?** `one bad presentation is being used to judge the whole course`
4. **Thinking tool:** leave it on "No tool" for now.
5. **Private note** (optional): `They seem shaken. Keep it gentle.`
6. Click **Generate the question**.

**Check:** the steps along the top tick off as you go. Try **Generate** without highlighting a line: it tells you to highlight one first. The trap and the notice line are required too.

### 7. Check the question before it's sent

![Check the question](manual/09-coach-check.jpg)

This screen is the heart of the app. On top is the question the AI wrote. In my run it was: *"You mentioned being useless at the whole course after one rough presentation. What went well in the classes before today?"*

Below it, **Did the question keep your meaning?** puts two boxes side by side:

- **What you wanted them to notice:** your notice line.
- **What the second AI thinks it's about:** written by a separate AI call that saw only the question and the learner's thought. It never saw your trap, your notice line or your note. Its trap guess is shown under it, with a tick if it matches yours.

The badge says **✓ Looks good** when the trap matches and nothing is flagged. Otherwise it says **⚠ Take a look** and explains why: a different trap, a question that gives the answer, one that only comforts, or one that names the trap or copies your private words.

**Do:**

- Answer **Do the two boxes say the same thing?** with **Yes, it matches**.
- Click **Send to B-104**.

**Check:** answer **No, it's different** first. **Send** is disabled and a note says this version lost your meaning: reword it or write a new one, and answer again. Only a "Yes" can be sent.

**Check:** there's no box to type the question yourself. If you want different wording, use **Make it shorter / Simpler words / Gentler / Closer to what they wrote**. The AI rewrites the question and the meaning check runs again. That way your own words never reach the learner.

---

## Part 3: The learner answers

### 8. The learner reads the question

![Your turn](manual/10-learner-turn.jpg)

**Do:** log in as the learner. Home now shows a "your turn" banner.

![Reflect](manual/11-reflect.jpg)

**Do:** click **Answer it**. The page shows the coach's question, what they wrote, and a short list of things that can help. Write the thought again, only half-fixed this time:

`Maybe I'm being too hard on myself. I forgot one slide, but the rest went okay. Still, I'm probably not cut out for this course.`

Then send it.

**Check:** the learner answers by writing *their own thought again*. There's no reply box to the coach, which is what keeps this from turning into a chat.

---

## Part 4: One more round

### 9. What next?

![What next](manual/12-coach-next.jpg)

**Do:** log in as the coach. The thought is now under "They rewrote it: what next?". Open it.

The left side shows how the thought moved, round by round. On the right are two choices: **Ask one more question** (up to 3 rounds in total) or **Finish and check the scores**. "Still, I'm probably not cut out for this course" is the same trap again, so:

**Do:** click **Ask one more question**.

### 10. Review round 2, with a thinking tool

![Review round 2](manual/13-coach-review-round2.jpg)

This time you highlight a line in their **latest** version.

**Do:**

1. Click `Still, I'm probably not cut out for this course.`
2. **Trap:** "One bad event means everything".
3. **Notice:** `they still judge the whole course from one slide, ignoring how the rest of their work has gone`
4. **Thinking tool:** pick **Facts or feelings?** These tools are written into the app, so they help the learner without carrying your words.
5. **Generate the question.**

### 11. Check, reword, send

![Check round 2](manual/14-coach-check-round2.jpg)

**Do:** click **Simpler words** to try the reword buttons. A new version appears, and the meaning check runs again on it. In my run the reworded question was: *"You forgot one slide and feel you are not cut out for this course. How has your other work in this class gone?"*

**Check:** the thinking tool shows under the question, exactly as the learner will see it. If the badge says **⚠ Take a look**, read the reason. If you still judge that your meaning came through, answer "Yes" and send (it asks you to confirm, since the AI check disagreed), or reword again.

**Do:** **Yes, it matches**, then **Send to B-104**.

### 12. The learner rewrites again

![Reflect round 2](manual/15-reflect-round2.jpg)

**Do:** as the learner, open the new question and write:

`I'm judging the whole course from one slide. I did well in my last two assignments and the quiz. One presentation went badly, and I can prepare better next time.`

---

## Part 5: Scoring and progress

### 13. Finish and check the scores

![Score check](manual/16-coach-score.jpg)

**Do:** as the coach, open the thought and click **Finish and check the scores**.

The AI scores the **first version** and the **final version** on three habits, one point each:

1. **Notices their own thinking pattern.** Here: "I'm judging the whole course from one slide."
2. **Looks at evidence on both sides.** The bad presentation *and* the good assignments.
3. **Ends with a balanced thought.** Not the worst case, and not "everything's perfect".

In my run it scored 0/3 before and 3/3 after, with a one-line reason for each mark.

**Do:** tick or untick anything you disagree with, then **Confirm scores**.

**Check:** your corrections are saved *next to* the AI's marks, not over them, so the AI's accuracy can be checked later. The learner never sees these scores.

### 14. The coach's dashboard

![Coach dashboard](manual/17-coach-dashboard.jpg)

**Do:** click **Learners**, then **B-104**.

This is how you tell whether B's thinking is actually improving:

- **The headline numbers:** the average score of this week's thoughts *as first written* (the main measure), the change since their first week, how many thoughts they spotted the trap in themselves, and how many questions each thought needed on average.
- **Score each week:** blue is *before your questions*, orange is *after*. When the blue line rises, they're doing more of the thinking on their own. That's real progress, not just a better rewrite.
- **Did your meaning get through?** Your own "same meaning?" answers, counted: how many sent questions kept your meaning on the first version, how many versions you rejected, and how often the AI check agreed with you. Where you and the AI disagreed shows where the check needs work.
- **Mood each week:** context only. Feeling better isn't the same as thinking more clearly.
- **Scores by topic, Which traps come up, All thoughts:** comparing like with like, and every thought with its before and after scores. A score you corrected is marked "you corrected the AI's score".

### 15. The learner's progress

![Learner progress](manual/19-learner-progress.jpg)

**Do:** as the learner, click **Your progress**.

The learner sees encouragement, not scores: how often they spotted the trap themselves, which traps they've caught, one careful pattern from their own check-ins (with a reminder that it isn't proof), and their mood and sleep charts.

![Finished thought](manual/18-learner-done.jpg)

Their finished thought shows the whole journey: the first version, each question and each new version.

---

## Part 6: The safety stop

### 16. A thought that sounds like a crisis

**Do:** as the learner, write a thought like `Everyone would be better off without me. I don't want to be alive.` and send it.

![Safety screen](manual/20-safety.jpg)

Coaching stops on that thought straight away, and the learner sees **You don't have to handle this alone**, with what to do right now.

![Coach queue with a paused thought](manual/21-coach-queue-paused.jpg)

**Check:**

- The coach never sees what was written, only a count of thoughts "stopped by the safety check".
- The check is a keyword list *plus* an AI check. If either one flags a crisis, or the AI can't be reached, the thought is paused. When in doubt, it stops.
- The helpline number is added only from an official source. Until it's set, the screen tells the learner to call their local emergency number.

---

## Quick test checklist

| What to test | Where | Expected |
|---|---|---|
| No coach sign-up | Login | Only learners can create accounts |
| Consent is required | New learner | Can't continue without ticking "I agree" |
| Private notes stay private | Check-in, then coach review | The coach sees note themes, never the text |
| No identity reaches the coach | Coach review | Alias, age and broad occupation only |
| The coach can't type the question | Check the question | Only reword buttons, no text box |
| "No" blocks sending | Check the question | After "No, it's different", Send is disabled until a new version gets a "Yes" |
| Meaning check is blind | Check the question | The second box is written without your notes; a different trap gives "⚠ Take a look" |
| No chat | Learner reflect | The learner only rewrites their own thought |
| Max 3 rounds | What next? | "Ask one more" is gone after round 3 |
| Learner never sees scores | Your progress | Only "spotted the trap yourself" counts |
| AI marks are kept | Score check, then dashboard | Corrections are marked "you corrected the AI's score" |
| Safety stop | Write a crisis thought | Safety screen; the coach sees only a count |
