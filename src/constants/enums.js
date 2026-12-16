// Shared enums from SPEC sections 7 and 8.
module.exports = {
  ROLES: ['coach', 'learner'],
  SCENARIO_TYPES: ['study', 'work', 'relationship', 'money', 'other'],
  ENTRY_STATUSES: ['waiting', 'question_sent', 'rewritten', 'scored', 'safety_stop'],
  EPISODE_STATUSES: ['open', 'closed'],
  CONFIDENCE_LEVELS: ['low', 'medium', 'high'],
  DRAFT_TYPES: ['first', 'rewrite'],
};
