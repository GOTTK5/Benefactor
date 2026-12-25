const test = require('node:test');
const assert = require('node:assert');

process.env.GEMINI_API_KEY = 'test-key';
process.env.GEMINI_MODEL = 'gemini-busy-quota';
const gemini = require('../src/ai/gemini');

const json = (status, body) => ({ ok: status < 300, status, json: async () => body, text: async () => JSON.stringify(body) });

test('a model out of quota (429) falls back to another model and stays on it', async () => {
  const calls = [];
  const realFetch = global.fetch;
  global.fetch = async (url) => {
    calls.push(url);
    if (url.includes('gemini-busy-quota:generateContent')) return json(429, { error: { message: 'quota' } });
    if (url.includes('/models?')) return json(200, { models: [
      { name: 'models/gemini-busy-quota', supportedGenerationMethods: ['generateContent'] },
      { name: 'models/gemini-9-flash', supportedGenerationMethods: ['generateContent'] },
      { name: 'models/gemini-9-flash-lite', supportedGenerationMethods: ['generateContent'] },
    ] });
    if (url.includes('gemini-9-flash-lite:generateContent')) return json(200, { candidates: [{ content: { parts: [{ text: 'from lite' }] } }] });
    return json(500, {});
  };
  try {
    assert.equal(await gemini.generate({ systemPrompt: 's', message: 'm' }), 'from lite');
    calls.length = 0;
    await gemini.generate({ systemPrompt: 's', message: 'again' });
    assert.equal(calls.length, 1);
    assert.match(calls[0], /gemini-9-flash-lite:generateContent/);
  } finally {
    global.fetch = realFetch;
  }
});

test('plain-language quota error', () => {
  assert.match(gemini.describeError(Object.assign(new Error('x'), { status: 429 })), /quota/);
});

test('a busy model (503) is not retried: another model answers at once, and is used for the next calls', async () => {
  const g = (() => { delete require.cache[require.resolve('../src/ai/gemini')]; process.env.GEMINI_MODEL = 'gemini-busy-now'; return require('../src/ai/gemini'); })();
  const calls = [];
  const realFetch = global.fetch;
  global.fetch = async (url) => {
    calls.push(url);
    if (url.includes('gemini-busy-now:generateContent')) return json(503, { error: { message: 'busy' } });
    if (url.includes('/models?')) return json(200, { models: [
      { name: 'models/gemini-busy-now', supportedGenerationMethods: ['generateContent'] },
      { name: 'models/gemini-9-flash-lite', supportedGenerationMethods: ['generateContent'] },
    ] });
    if (url.includes('gemini-9-flash-lite:generateContent')) return json(200, { candidates: [{ content: { parts: [{ text: 'quick' }] } }] });
    return json(500, {});
  };
  try {
    assert.equal(await g.generate({ systemPrompt: 's', message: 'm' }), 'quick');
    assert.equal(calls.filter((u) => u.includes('gemini-busy-now:generateContent')).length, 1); // no retries
    calls.length = 0;
    await g.generate({ systemPrompt: 's', message: 'again' });
    assert.deepEqual(calls.map((u) => u.includes('gemini-9-flash-lite')), [true]); // straight to the stand-in
  } finally {
    global.fetch = realFetch;
  }
});

test('a busy model falls back to lite models first, not to slower big models', async () => {
  const g = (() => { delete require.cache[require.resolve('../src/ai/gemini')]; process.env.GEMINI_MODEL = 'gemini-busy-again'; return require('../src/ai/gemini'); })();
  const calls = [];
  const realFetch = global.fetch;
  global.fetch = async (url) => {
    calls.push(url);
    if (url.includes('gemini-busy-again:generateContent')) return json(503, { error: { message: 'busy' } });
    if (url.includes('/models?')) return json(200, { models: [
      { name: 'models/gemini-busy-again', supportedGenerationMethods: ['generateContent'] },
      { name: 'models/gemini-9-flash', supportedGenerationMethods: ['generateContent'] },
      { name: 'models/gemini-9-flash-lite', supportedGenerationMethods: ['generateContent'] },
    ] });
    if (url.includes('gemini-9-flash-lite:generateContent')) return json(200, { candidates: [{ content: { parts: [{ text: 'lite answered' }] } }] });
    return json(503, { error: { message: 'busy too' } });
  };
  try {
    assert.equal(await g.generate({ systemPrompt: 's', message: 'm' }), 'lite answered');
    assert.equal(calls.filter((u) => u.includes('gemini-9-flash:generateContent')).length, 0); // the big model was never tried
  } finally {
    global.fetch = realFetch;
  }
});
