const path = require('path');
const express = require('express');
const session = require('express-session');
const { MongoStore } = require('connect-mongo');
const config = require('./config');
const { loadUser, requireRole, requireConsent, homeFor } = require('./middleware/auth');
const authRoutes = require('./routes/auth');
const entryRoutes = require('./routes/entries');
const coachRoutes = require('./routes/coach');
const checkinRoutes = require('./routes/checkins');
const progressRoutes = require('./routes/progress').router;
const dashboardRoutes = require('./routes/dashboard');

const PUBLIC = path.join(__dirname, '..', 'public');
const page = (name) => (req, res) => res.sendFile(path.join(PUBLIC, name));

function createApp({ mongoClient } = {}) {
  const app = express();
  app.disable('x-powered-by');
  // Hosts like Render end HTTPS at a proxy. Without this, the secure cookie is never set in production.
  if (config.isProd) app.set('trust proxy', 1);
  app.use(express.json({ limit: '50kb' }));
  // Express 5 leaves req.body undefined when a request has no JSON body. Routes read req.body.x,
  // so give them an empty object instead of a crash (500).
  app.use((req, res, next) => {
    if (req.body == null || typeof req.body !== 'object' || Array.isArray(req.body)) req.body = {};
    next();
  });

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

  // For Render's health check: is the server up and the database connected?
  app.get('/api/health', (req, res) => {
    const db = require('mongoose').connection.readyState === 1;
    res.status(db ? 200 : 503).json({ ok: db, db: db ? 'connected' : 'not connected' });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/entries', entryRoutes);
  app.use('/api/coach', coachRoutes);
  app.use('/api/checkins', checkinRoutes);
  app.use('/api/progress', progressRoutes);
  app.use('/api/coach/learners', dashboardRoutes);
  // Helpline for the Safety screen (from settings only; see config.helpline).
  app.get('/api/safety/helpline', requireRole('learner'), (req, res) => {
    const h = config.helpline;
    res.json({ configured: Boolean(h.name && h.phone), name: h.name, phone: h.phone, url: h.url, sourceUrl: h.sourceUrl });
  });

  // Pages
  app.get('/', (req, res) => res.redirect(req.user ? homeFor(req.user) : '/login'));
  app.get('/login', (req, res) => (req.user ? res.redirect(homeFor(req.user)) : page('login.html')(req, res)));
  app.get('/consent', requireRole('learner'), (req, res) => (req.user.consent?.given ? res.redirect('/learner') : page('consent.html')(req, res)));
  app.get('/learner', requireRole('learner'), requireConsent, page('learner-home.html'));
  app.get('/learner/write', requireRole('learner'), requireConsent, page('learner-write.html'));
  // The Safety screen. No consent check: it must always open.
  app.get('/learner/safety', requireRole('learner'), page('learner-safety.html'));
  app.get('/learner/paused', (req, res) => res.redirect('/learner/safety'));
  app.get('/learner/entry/:id', requireRole('learner'), requireConsent, page('learner-reflect.html'));
  app.get('/learner/progress', requireRole('learner'), requireConsent, page('learner-progress.html'));
  app.get('/coach', requireRole('coach'), page('coach-queue.html'));
  app.get('/coach/review/:id', requireRole('coach'), page('coach-review.html'));
  app.get('/coach/approve/:id', requireRole('coach'), page('coach-approve.html'));
  app.get('/coach/score/:id', requireRole('coach'), page('coach-score.html'));
  app.get('/coach/next/:id', requireRole('coach'), page('coach-next.html'));
  app.get('/coach/learner/:id', requireRole('coach'), page('coach-learner.html'));
  // "Learners" in the coach's header: straight to the dashboard when there's one learner, else the list.
  app.get('/coach/learners', requireRole('coach'), async (req, res, next) => {
    try {
      const { User } = require('./models');
      const learners = await User.find({ role: 'learner', coachId: req.user._id }, { _id: 1 }).limit(2).lean();
      res.redirect(learners.length === 1 ? `/coach/learner/${learners[0]._id}` : '/coach#learners');
    } catch (err) {
      next(err);
    }
  });
  app.use('/static', express.static(path.join(PUBLIC, 'static')));

  app.use((req, res) => res.status(404).json({ error: 'Not found' }));
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    // Bad requests caught by Express itself (broken JSON, a body over 50 kB) keep their 4xx code.
    const status = err.status || err.statusCode;
    if (status >= 400 && status < 500) {
      const error = err.type === 'entity.too.large' ? 'That is too long to send' : 'The request could not be read';
      return res.status(status).json({ error });
    }
    console.error(err);
    res.status(500).json({ error: 'Something went wrong' });
  });

  return app;
}

module.exports = { createApp };
