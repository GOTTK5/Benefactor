const path = require('path');
const express = require('express');
const session = require('express-session');
const { MongoStore } = require('connect-mongo');
const config = require('./config');
const { loadUser, requireRole, homeFor } = require('./middleware/auth');
const authRoutes = require('./routes/auth');
const entryRoutes = require('./routes/entries');
const coachRoutes = require('./routes/coach');
const checkinRoutes = require('./routes/checkins');

const PUBLIC = path.join(__dirname, '..', 'public');
const page = (name) => (req, res) => res.sendFile(path.join(PUBLIC, name));

function createApp({ mongoClient } = {}) {
  const app = express();
  app.disable('x-powered-by');
  // Hosts like Render end HTTPS at a proxy. Without this, the secure cookie is never set in production.
  if (config.isProd) app.set('trust proxy', 1);
  app.use(express.json({ limit: '50kb' }));

  app.use(
    session({
      name: 'sid',
      secret: config.sessionSecret,
      resave: false,
      saveUninitialized: false,
      store: MongoStore.create(mongoClient ? { client: mongoClient } : { mongoUrl: config.mongoUri }),
      cookie: { httpOnly: true, sameSite: 'lax', secure: config.isProd, maxAge: 1000 * 60 * 60 * 8 },
    })
  );
  app.use(loadUser);

  app.use('/api/auth', authRoutes);
  app.use('/api/entries', entryRoutes);
  app.use('/api/coach', coachRoutes);
  app.use('/api/checkins', checkinRoutes);

  // Pages
  app.get('/', (req, res) => res.redirect(req.user ? homeFor(req.user) : '/login'));
  app.get('/login', (req, res) => (req.user ? res.redirect(homeFor(req.user)) : page('login.html')(req, res)));
  app.get('/learner', requireRole('learner'), page('learner-home.html'));
  app.get('/learner/write', requireRole('learner'), page('learner-write.html'));
  app.get('/learner/paused', requireRole('learner'), page('learner-paused.html'));
  app.get('/learner/entry/:id', requireRole('learner'), page('learner-reflect.html'));
  app.get('/coach', requireRole('coach'), page('coach-queue.html'));
  app.get('/coach/review/:id', requireRole('coach'), page('coach-review.html'));
  app.get('/coach/approve/:id', requireRole('coach'), page('coach-approve.html'));
  app.get('/coach/score/:id', requireRole('coach'), page('coach-score.html'));
  app.use('/static', express.static(path.join(PUBLIC, 'static')));

  app.use((req, res) => res.status(404).json({ error: 'Not found' }));
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong' });
  });

  return app;
}

module.exports = { createApp };
