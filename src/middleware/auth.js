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

function homeFor(user) {
  return user.role === 'coach' ? '/coach' : '/learner';
}

module.exports = { loadUser, requireRole, homeFor };
