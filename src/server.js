const config = require('./config');
const { connect, syncAllIndexes } = require('./db');
const { createApp } = require('./app');

async function main() {
  const conn = await connect();
  await syncAllIndexes();
  const app = createApp({ mongoClient: conn.getClient() });
  if (!config.gemini.apiKey) {
    console.warn('[config] GEMINI_API_KEY is not set: questions and scores cannot be made, and learners can't send thoughts, because the safety check can't run.');
  }
  if (!config.helpline.name || !config.helpline.phone) {
    console.warn('[config] HELPLINE_NAME / HELPLINE_PHONE are not set: the Safety screen shows only general advice. Fill them in from an official source.');
  }
  app.listen(config.port, () => console.log(`Listening on http://localhost:${config.port}`));
}

main().catch((err) => {
  console.error('Failed to start:', err.message);
  process.exit(1);
});
