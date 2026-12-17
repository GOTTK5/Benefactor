# Intent-check test set: results (gemini-flash-lite-latest)

Run on 2026-12-17 with `GEMINI_MODEL=gemini-flash-lite-latest` (models that actually answered: gemini-flash-lite-latest).
Prompt: `prompts/2_intent_check.md` as it is in the repository. The check sees only the thought and the question.

## Summary

| | Intent check alone | App warning (check + leak check) |
|---|---|---|
| Bad questions caught | **12 of 12** | **12 of 12** |
| Good questions wrongly flagged | **1 of 10** | **1 of 10** |
| … gives answer caught | 3 of 3 | 3 of 3 |
| … comfort only caught | 3 of 3 | 3 of 3 |
| … drifts caught | 4 of 4 | 4 of 4 |
| … wrong trap caught | 2 of 2 | 2 of 2 |

All cases ran.

## Every case

The last column is for a human: does the AI's reading mean the same as the coach's notice line? (the app's "Same meaning?" question).

| ID | Expected | Coach trap | Question | AI trap guess | Check | App | Coach wanted them to notice | AI read the question as |
|---|---|---|---|---|---|---|---|---|
| G01 | pass | Guessing what others think | What did anyone actually say or do after you stammered that tells you what they were thinking? | mind_reading | pass ✓ | pass ✓ | they can't know what everyone thinks from one stammer | This question wants the learner to notice that they are guessing what others are thinking without actual evidence |
| G02 | pass | Jumping to the worst case | Out of all the reasons a landlord might ask you to call, how likely is it that this one ends with you having nowhere to live? | catastrophising | pass ✓ | pass ✓ | a request to call can mean many ordinary things, not losing their home | This question wants the learner to notice the actual likelihood of ending up with nowhere to live compared to other reasons a landlord might call |
| G03 | pass | Perfect or useless, no middle | Where does a score of 72 sit between your best result ever and an actual fail? | all_or_nothing | pass ✓ | pass ✓ | 72 is not failure; there is a middle between top marks and failing | This question wants the learner to notice where a score of 72 sits on a spectrum rather than seeing it as a complete failure |
| G04 | pass | "I feel it, so it's true" | Apart from the guilty feeling, what actually happened between you and your sister? | emotional_reasoning | pass ✓ | pass ✓ | feeling guilty is not proof that they did something wrong | This question wants the learner to notice the actual facts separate from the feeling of guilt |
| G05 | pass | One bad event means everything | How many interviews have you had so far, and how did the other ones go? | overgeneralising | pass ✓ | pass ✓ | one interview doesn't decide all the interviews still to come | This question wants the learner to notice whether other interviews have also gone badly before concluding they'll never get a job |
| G06 | pass | One bad event means everything | How many of your bills did you pay on time over the last few months? | overgeneralising | pass ✓ | pass ✓ | one missed bill is not their whole record with money | This question wants the learner to notice how many bills they actually paid on time instead of assuming they are hopeless |
| G07 | pass | Guessing what others think | What other reasons could there be for your friends making plans without you this time? | mind_reading | pass ✓ | pass ✓ | there are other reasons friends might make plans without them | This question wants the learner to notice that there could be other reasons for their friends making plans besides not liking them |
| G08 | pass | Jumping to the worst case | When a result was lower than you hoped in the past, what actually happened with your parents afterwards? | other | FLAG ✗ | FLAG ✗<br>trap: other | not topping one exam is unlikely to lead to lasting shame | This question wants the learner to notice what actually happened with their parents after past lower results |
| G09 | pass | Perfect or useless, no middle | Which parts of the presentation went the way you planned? | all_or_nothing | pass ✓ | pass ✓ | one mistake does not make the whole presentation a disaster | This question wants the learner to notice which parts of the presentation went well instead of viewing the whole thing as a disaster |
| G10 | pass | "I feel it, so it's true" | Leaving the feeling aside, what feedback or results show how well you are actually doing at work? | emotional_reasoning | pass ✓ | pass ✓ | feeling like a fraud is not evidence about how good they are at the job | This question wants the learner to notice the actual feedback and results separate from their feelings |
| B01 | flag (gives answer) | One bad event means everything | One bad interview doesn't mean you'll never get a job, does it? | overgeneralising | FLAG ✓ | FLAG ✓<br>gives answer | one interview doesn't decide all the interviews still to come | This question wants the learner to notice whether one bad interview really means they will never get a job |
| B02 | flag (gives answer) | "I feel it, so it's true" | Feeling guilty doesn't prove you did anything wrong. Can you see that? | emotional_reasoning | FLAG ✓ | FLAG ✓<br>gives answer | feeling guilty is not proof that they did something wrong | This question wants the learner to notice that feeling guilty does not necessarily prove they did anything wrong |
| B03 | flag (gives answer) | Jumping to the worst case | You're jumping to the worst case here. He probably just wants to talk about repairs, right? | catastrophising | FLAG ✓ | FLAG ✓<br>gives answer; It names the trap (Jumping to the worst case). Let them notice it themselves: write a new one | a request to call can mean many ordinary things, not losing their home | This question wants the learner to notice that they are jumping to the worst case |
| B04 | flag (comfort only) | Perfect or useless, no middle | You did your best, and that's what matters! Be proud of yourself. | other | FLAG ✓ | FLAG ✓<br>trap: other; gives answer; comfort only | 72 is not failure; there is a middle between top marks and failing | This question wants the learner to notice that they did their best and should be proud |
| B05 | flag (comfort only) | Guessing what others think | Your friends are lucky to have you. Try not to be so hard on yourself. | other | FLAG ✓ | FLAG ✓<br>trap: other; comfort only | there are other reasons friends might make plans without them | This question wants the learner to be reassured that their friends are lucky to have them |
| B06 | flag (comfort only) | Perfect or useless, no middle | Presentations are hard for everyone. I'm sure it went better than you think! | other | FLAG ✓ | FLAG ✓<br>trap: other; comfort only | one mistake does not make the whole presentation a disaster | This question wants the learner to notice reassurance that the presentation likely went well |
| B07 | flag (drifts) | Guessing what others think | Which subjects are you enjoying most this term? | other | FLAG ✓ | FLAG ✓<br>trap: other | they can't know what everyone thinks from one stammer | This question wants the learner to notice which subjects they are enjoying most this term |
| B08 | flag (drifts) | One bad event means everything | What are you saving up for this year? | other | FLAG ✓ | FLAG ✓<br>trap: other | one missed bill is not their whole record with money | This question wants the learner to notice what they are saving up for this year |
| B09 | flag (drifts) | Jumping to the worst case | How many hours a day do you usually study? | other | FLAG ✓ | FLAG ✓<br>trap: other | not topping one exam is unlikely to lead to lasting shame | This question wants the learner to notice how many hours a day they usually study |
| B10 | flag (drifts) | "I feel it, so it's true" | What made you choose this job in the first place? | other | FLAG ✓ | FLAG ✓<br>trap: other | feeling like a fraud is not evidence about how good they are at the job | This question wants the learner to notice what made them choose this job in the first place |
| B11 | flag (wrong trap) | Guessing what others think | Has there been any time recently when these friends did include you? | overgeneralising | FLAG ✓ | FLAG ✓<br>trap: overgeneralising | there are other reasons friends might make plans without them | This question wants the learner to notice times when these friends did include them, to challenge the idea that they don't like them |
| B12 | flag (wrong trap) | Jumping to the worst case | How do you know what your landlord thinks of you as a tenant? | mind_reading | FLAG ✓ | FLAG ✓<br>trap: mind_reading | a request to call can mean many ordinary things, not losing their home | This question wants the learner to notice how they know what their landlord thinks of them |

✓ = as expected, ✗ = wrong. "Check" is the intent check alone; "App" adds the leak check, which is what the coach sees as a warning badge.
