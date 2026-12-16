const { User } = require('../models');

// Loads req.user from the session, if any.
async function loadUser(req, res, next) {
  if (!req.session.userId) return next();
  try {
    req.user = await User.findById(req.session.userId);
    if (!req.user) delete req.session.userId;
    next();
  } catch (err) {
    next(err);
  }
}

function wantsJson(req) {
  return req.path.startsWith('/api/') || req.originalUrl.startsWith('/api/');
}

// Only lets in a logged-in user with the given role.
function requireRole(role) {
  return (req, res, next) => {
    if (!req.user) {
      return wantsJson(req) ? res.status(401).json({ error: 'Not logged in' }) : res.redirect('/login');
    }
    if (req.user.role !== role) {
      return wantsJson(req) ? res.status(403).json({ error: 'Wrong role' }) : res.redirect(homeFor(req.user));
    }
    next();
  };
}

// A learner who has not given consent goes to the Consent screen first (SPEC section 12, screen 2).
function homeFor(user) {
  if (user.role === 'coach') return '/coach';
  return user.consent && user.consent.given ? '/learner' : '/consent';
}

// Learner pages and APIs need consent. Use after requireRole('learner').
function requireConsent(req, res, next) {
  if (req.user && req.user.consent && req.user.consent.given) return next();
  return wantsJson(req) ? res.status(403).json({ error: 'Please read and accept the consent first', redirect: '/consent' }) : res.redirect('/consent');
}

module.exports = { loadUser, requireRole, requireConsent, homeFor };
