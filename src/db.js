const mongoose = require('mongoose');
const config = require('./config');

async function connect() {
  await mongoose.connect(config.mongoUri);
  return mongoose.connection;
}

// Makes the database indexes match the models: adds new ones and drops old ones
// (e.g. the one-review-per-entry index from before coaching rounds). Safe to run on every start.
async function syncAllIndexes() {
  const models = require('./models');
  // Records from before coaching rounds have no round number: they were all round 1.
  for (const name of ['Entry', 'CoachReview', 'Question', 'Rewrite']) {
    const res = await models[name].updateMany({ round: { $exists: false } }, { $set: { round: 1 } });
    if (res.modifiedCount) console.log(`[db] gave ${res.modifiedCount} older ${name} record(s) round 1`);
  }
  for (const model of Object.values(models)) await model.syncIndexes();
}

module.exports = { connect, syncAllIndexes, mongoose };
