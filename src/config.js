require('dotenv').config({ quiet: true });

const isProd = process.env.NODE_ENV === 'production';

if (isProd && !process.env.SESSION_SECRET) {
  throw new Error(
    'SESSION_SECRET must be set in production. Add it as an environment variable: a long random string, e.g. from ' +
      `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))" (on Render: Environment → Add → Generate).`
  );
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
  // Safety screen helpline. MUST be filled in from an official source (SPEC section 14):
  // never from memory. Empty = the screen shows general advice and a "not set up" notice.
  helpline: {
    get name() { return process.env.HELPLINE_NAME || ''; },
    get phone() { return process.env.HELPLINE_PHONE || ''; },
    get url() { return process.env.HELPLINE_URL || ''; },
    get sourceUrl() { return process.env.HELPLINE_SOURCE_URL || ''; }, // the official page it was checked on
  },
  lowSleepHours: Number(process.env.LOW_SLEEP_HOURS) || 6, // below this = a low-sleep day
  // Same Gemini setup as the Twin project.
  gemini: {
    get apiKey() { return process.env.GEMINI_API_KEY || ''; },
    // Fast and with a bigger free quota than gemini-flash-latest (measured: ~1 s to write a question).
    get model() { return process.env.GEMINI_MODEL || 'gemini-flash-lite-latest'; },
    // Tests only: point the client at a local fake Gemini server.
    get baseUrl() { return process.env.GEMINI_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta'; },
  },
};
