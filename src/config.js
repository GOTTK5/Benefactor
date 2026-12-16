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
  timezone: process.env.APP_TIMEZONE || 'Asia/Kolkata',
  // Section 9: episode rule, kept configurable. Mood is 1-5.
  episode: {
    lowMoodMax: Number(process.env.EPISODE_LOW_MOOD_MAX) || 2, // mood at or below this is "low"
    minDays: Number(process.env.EPISODE_MIN_DAYS) || 3, // this many low days in a row = an episode
  },
  lowSleepHours: Number(process.env.LOW_SLEEP_HOURS) || 6, // below this = a low-sleep day
  // Same Gemini setup as the Twin project.
  gemini: {
    get apiKey() { return process.env.GEMINI_API_KEY || ''; },
    get model() { return process.env.GEMINI_MODEL || 'gemini-flash-latest'; },
    // Tests only: point the client at a local fake Gemini server.
    get baseUrl() { return process.env.GEMINI_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta'; },
  },
};
