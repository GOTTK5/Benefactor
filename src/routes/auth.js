const express = require('express');
const bcrypt = require('bcryptjs');
const { User } = require('../models');
const { OCCUPATIONS, isValidOccupation } = require('../constants/occupations');
const { homeFor } = require('../middleware/auth');

const router = express.Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;
// Compared against when the email is unknown, so a wrong email takes as long as a wrong password.
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', 10);

// Starts a fresh session for the user (avoids session fixation).
function startSession(req, user) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((err) => {
      if (err) return reject(err);
      req.session.userId = String(user._id);
      req.session.role = user.role;
      req.session.save((err2) => (err2 ? reject(err2) : resolve()));
    });
  });
}

// Next free learner alias: B-<highest number + 1>.
async function nextLearnerAlias() {
  const learners = await User.find({ role: 'learner' }, { alias: 1 }).lean();
  const max = learners.reduce((m, u) => {
    const n = Number(String(u.alias).replace(/^B-/, ''));
    return Number.isFinite(n) && n > m ? n : m;
  }, 100);
  return `B-${max + 1}`;
}

// Fixed dropdown lists for the signup form.
router.get('/meta/occupations', (req, res) => res.json(OCCUPATIONS));

// Login for both roles. Each role is sent to its own home.
router.post('/login', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const user = email ? await User.findOne({ email }) : null;
    const ok = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);
    if (!user || !ok) return res.status(401).json({ error: 'Email or password is wrong' });
    await startSession(req, user);
    res.json({ user: user.toSafeJSON(), redirect: homeFor(user) });
  } catch (err) {
    next(err);
  }
});

// Learner signup only. There is no coach signup: coaches come from scripts/seed.js.
router.post('/signup', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const age = Number(req.body.age);
    const category = String(req.body.occupationCategory || '');
    const detailRaw = req.body.occupationDetail;
    const detail = detailRaw == null || detailRaw === '' ? null : String(detailRaw);

    const errors = [];
    if (!EMAIL_RE.test(email)) errors.push('Enter a valid email');
    if (password.length < MIN_PASSWORD) errors.push(`Password must be at least ${MIN_PASSWORD} characters`);
    if (!Number.isInteger(age) || age < 18 || age > 120) errors.push('You must be 18 or older to use this app');
    if (!isValidOccupation(category, detail)) errors.push('Choose an occupation from the lists');
    if (errors.length) return res.status(400).json({ error: errors.join('. ') });

    if (await User.exists({ email })) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }

    // 1 coach : 1 learner in the demo. Every new learner goes to the seeded coach.
    const coach = await User.findOne({ role: 'coach' }).sort({ createdAt: 1 });
    if (!coach) return res.status(503).json({ error: 'No coach is set up yet. Run the seed script.' });

    const passwordHash = await bcrypt.hash(password, 10);
    let user;
    for (let attempt = 0; attempt < 5 && !user; attempt++) {
      try {
        user = await User.create({
          role: 'learner', // never taken from the request
          alias: await nextLearnerAlias(),
          email,
          passwordHash,
          age,
          occupation: { category, detail },
          consent: { given: false, date: null },
          coachId: coach._id,
        });
      } catch (err) {
        // Retry only if two signups raced for the same alias.
        if (err.code === 11000 && err.keyPattern && err.keyPattern.alias) continue;
        if (err.code === 11000 && err.keyPattern && err.keyPattern.email) {
          return res.status(409).json({ error: 'An account with this email already exists' });
        }
        throw err;
      }
    }
    if (!user) return res.status(500).json({ error: 'Could not create the account. Try again.' });

    await startSession(req, user);
    res.status(201).json({ user: user.toSafeJSON(), redirect: homeFor(user) });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', (req, res, next) => {
  req.session.destroy((err) => {
    if (err) return next(err);
    res.clearCookie('sid');
    res.json({ redirect: '/login' });
  });
});

// Learner consent (first time, right after signup). Declining logs the learner out.
router.post('/consent', async (req, res, next) => {
  try {
    if (!req.user || req.user.role !== 'learner') return res.status(403).json({ error: 'Learners only' });
    if (req.body.agree !== true) return res.status(400).json({ error: 'Tick the box to agree' });
    req.user.consent = { given: true, date: new Date() };
    await req.user.save();
    res.json({ ok: true, redirect: '/learner' });
  } catch (err) {
    next(err);
  }
});

router.get('/me', (req, res) => {
  if (!req.user) return res.status(401).json({ error: 'Not logged in' });
  res.json({ user: req.user.toSafeJSON() });
});

module.exports = router;
