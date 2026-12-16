module.exports = {
  // Part 1: context layer
  User: require('./User'),
  CheckIn: require('./CheckIn'),
  DailySummary: require('./DailySummary'),
  WeeklySummary: require('./WeeklySummary'),
  Episode: require('./Episode'),
  Relationship: require('./Relationship'),
  // Part 2: coaching
  Trap: require('./Trap'),
  Entry: require('./Entry'),
  CoachReview: require('./CoachReview'),
  Question: require('./Question'),
  Rewrite: require('./Rewrite'),
  Score: require('./Score'),
  CoachSummary: require('./CoachSummary'),
};
