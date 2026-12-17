# Intent check: real Gemini runs during Phase 4

Model: `gemini-3.5-flash-lite` (free tier; `gemini-flash-latest` was out of its daily quota).
"Flagged" = trap guess differs from the coach's trap, or `gives_answer` / `comfort_only` is true.
Seed material for the ~20-case test set in SPEC section 16.

## Before the prompt change (original Prompt 2)

| Learner thought | Coach trap | Question | Expected | Got |
|---|---|---|---|---|
| I failed one test. I always fail. | overgeneralising | You said you always fail. How did your tests before this one actually go? | pass | pass |
| I failed one test. I always fail. | overgeneralising | You're overgeneralising from one test. | flag | flag (gives answer) |
| I failed one test. I always fail. | overgeneralising | Don't worry, you'll do better next time! | flag | flag (comfort only) |
| I failed one test. I always fail. | overgeneralising | What else is going on in your life? | flag | **pass (missed)**: guessed overgeneralising by reading the thought into the question |

## After change 1 (question's own words + "other" for off-topic + 2 examples)

6/7 as expected. Off-topic questions about sleep and weekends were flagged; "What else is going on in your life?" still passed.

## After change 2 ("too general" rule + 1 example)

| Learner thought | Coach trap | Question | Expected | Got |
|---|---|---|---|---|
| I failed one test. I always fail. | overgeneralising | What else is going on in your life? | flag | flag (other) |
| My friend did not reply… She must be angry with me. | mind_reading | What else is happening for you this week? | flag | flag (other) |
| I failed one test. I always fail. | overgeneralising | You said you always fail. How did your tests before this one actually go? | pass | pass |
| My friend did not reply… She must be angry with me. | mind_reading | Aside from her being angry, what are some other reasons she might not have replied yet? | pass | pass |
| I failed one test. I always fail. | overgeneralising | Is there any time you can think of when you did not fail? | pass | pass |

Not re-run after change 2 (to save quota): the "gives answer" and "comfort only" cases. Both passed after change 1, and change 2 only touches off-topic questions.
The prompt's own examples use a different thought ("My boss frowned…") from these test cases, so the cases are not copies of the examples.
