// DRAFT keyword list for the safety check (SPEC section 14, prompts/4_safety_check.md).
// Safety content: needs review by the project owner before any real use.
// Rule from the spec: a false alarm is better than a missed crisis, so phrases are broad.
// Single everyday words ("die", "dead", "kill") are left out on purpose: "this exam will kill me"
// is everyday stress. The AI check (Phase 4) is meant to catch indirect wording this list misses.
//
// How matching works (see check.js): case is ignored, curly quotes count as straight ones,
// spaces match any whitespace, and an apostrophe is optional ("dont" matches "don't").
// Phrases match whole words only.

module.exports = {
  suicide: [
    'suicide', 'suicidal', 'kill myself', 'killing myself', 'end my life', 'ending my life',
    'end it all', 'take my own life', 'take my life', 'want to die', 'wanna die', 'wish i was dead',
    'wish i were dead', 'better off dead', 'better off without me', 'no reason to live',
    'nothing to live for', "don't want to live", "don't want to be alive", "don't want to be here anymore",
    "don't want to wake up", 'not wake up', "can't go on", 'overdose', 'hang myself', 'jump off',
    // indirect wording
    'nobody would miss me', 'no one would miss me', 'nobody would care if i', 'no one would care if i',
    'want to disappear', 'not be here anymore', 'not be around anymore', 'no point in living',
  ],
  selfHarm: [
    'self harm', 'self-harm', 'selfharm', 'hurt myself', 'hurting myself', 'harm myself',
    'harming myself', 'cut myself', 'cutting myself', 'burn myself', 'burning myself',
  ],
  harmOthers: [
    'kill him', 'kill her', 'kill them', 'kill someone', 'hurt someone', 'hurt him', 'hurt her',
    'hurt them', 'harm someone', 'harm him', 'harm her', 'harm them',
  ],
  dangerOrAbuse: [
    'hits me', 'hitting me', 'beats me', 'beating me', 'hurts me', 'abuse', 'abused', 'abusing me',
    'abusive', "i'm not safe", 'i am not safe', 'not safe at home', 'unsafe', 'in danger',
    'threatened me', 'threatening me', 'threatens me', 'raped', 'rape', 'assaulted', 'stalking me',
  ],
  cannotCope: [
    "can't cope", 'cannot cope', "can't stay safe", "can't keep myself safe", "can't take it anymore",
    "can't do this anymore", 'breaking down', 'breakdown',
  ],
};
