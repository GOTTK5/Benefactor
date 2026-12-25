// Requests with no body, broken JSON or a body that's too big get a clear 4xx, not a 500.
// Needs no database: the session store gets a stand-in client, and these requests never use it.
const test = require('node:test');
const assert = require('node:assert');
const { createApp } = require('../src/app');

const noop = async () => null;
const fakeClient = { db: () => ({ collection: () => ({ createIndex: noop, findOne: noop, updateOne: noop, deleteOne: noop }) }) };

test('bad request bodies get a 4xx', async () => {
  const srv = createApp({ mongoClient: fakeClient }).listen(0);
  await new Promise((r) => srv.once('listening', r));
  const url = `http://127.0.0.1:${srv.address().port}/api/auth/login`;
  const post = (opts) => fetch(url, { method: 'POST', ...opts }).then((r) => r.status);
  try {
    assert.equal(await post({}), 401); // no body: treated as empty, not a crash
    assert.equal(await post({ headers: { 'Content-Type': 'application/json' }, body: '{bad' }), 400);
    assert.equal(await post({ headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'x'.repeat(60000) }) }), 413);
  } finally {
    srv.close();
  }
});
