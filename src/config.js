require('dotenv').config({ quiet: true });

const isProd = process.env.NODE_ENV === 'production';

if (isProd && !process.env.SESSION_SECRET) {
  throw new Error('SESSION_SECRET must be set in production');
}

module.exports = {
  port: Number(process.env.PORT) || 3000,
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/coaching',
  sessionSecret: process.env.SESSION_SECRET || 'dev-only-secret-change-me',
  isProd,
  // Same Gemini setup as the Twin project.
  gemini: {
    get apiKey() { return process.env.GEMINI_API_KEY || ''; },
    get model() { return process.env.GEMINI_MODEL || 'gemini-flash-latest'; },
    // Tests only: point the client at a local fake Gemini server.
    get baseUrl() { return process.env.GEMINI_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta'; },
  },
};
