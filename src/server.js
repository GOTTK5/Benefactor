const config = require('./config');
const { connect } = require('./db');
const { createApp } = require('./app');

async function main() {
  const conn = await connect();
  const app = createApp({ mongoClient: conn.getClient() });
  app.listen(config.port, () => console.log(`Listening on http://localhost:${config.port}`));
}

main().catch((err) => {
  console.error('Failed to start:', err.message);
  process.exit(1);
});
