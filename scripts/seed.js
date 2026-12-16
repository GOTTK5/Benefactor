// Creates the only coach (no public coach signup exists), learner B-104,
// and the fixed system trap list. Safe to run more than once.
// Sample check-ins, episodes and entries are Phase 8 and are NOT created here.
require('dotenv').config({ quiet: true });
const bcrypt = require('bcryptjs');
const { connect, mongoose } = require('../src/db');
const { User, Trap } = require('../src/models');
const SYSTEM_TRAPS = require('../src/constants/traps');

const COACH = {
  email: process.env.SEED_COACH_EMAIL || 'coach@demo.local',
  password: process.env.SEED_COACH_PASSWORD || 'coach-demo-pass',
};
const LEARNER = {
  email: process.env.SEED_LEARNER_EMAIL || 'b104@demo.local',
  password: process.env.SEED_LEARNER_PASSWORD || 'learner-demo-pass',
};

async function upsertUser(filter, fields, password, onInsertOnly = {}) {
  const passwordHash = await bcrypt.hash(password, 10);
  return User.findOneAndUpdate(
    filter,
    { $set: { ...fields, passwordHash }, $setOnInsert: onInsertOnly },
    { upsert: true, returnDocument: 'after', runValidators: true, setDefaultsOnInsert: true }
  );
}

async function main() {
  await connect();
  await User.syncIndexes();
  await Trap.syncIndexes();

  for (const t of SYSTEM_TRAPS) {
    await Trap.updateOne({ key: t.key }, { $set: { ...t, addedBy: 'system' } }, { upsert: true });
  }

  const coach = await upsertUser({ alias: 'A-1' }, { role: 'coach', alias: 'A-1', email: COACH.email }, COACH.password);

  // findOneAndUpdate skips pre('validate'), so check the learner with a full validate first.
  const learnerFields = {
    role: 'learner',
    alias: 'B-104',
    email: LEARNER.email,
    age: 22,
    occupation: { category: 'student', detail: 'college' },
    coachId: coach._id,
  };
  // The sample learner has already consented. Set once, so reruns keep the original date.
  const consent = { consent: { given: true, date: new Date() } };
  await new User({ ...learnerFields, ...consent, passwordHash: 'x' }).validate();
  const learner = await upsertUser({ alias: 'B-104' }, learnerFields, LEARNER.password, consent);

  console.log('Seeded:');
  console.log(`  traps:   ${await Trap.countDocuments()}`);
  console.log(`  coach:   ${coach.alias}  ${COACH.email}`);
  console.log(`  learner: ${learner.alias} ${LEARNER.email} (coach ${coach.alias})`);
  console.log('Passwords come from SEED_*_PASSWORD in .env (see .env.example for the demo defaults).');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
