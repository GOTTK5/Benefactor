// Gemini REST client, adapted from the Twin project's backend/src/modules/ai/gemini.js
// (same API, same model fallback). Embeddings are left out: this project doesn't need them.

const config = require('../config');

const TIMEOUT_MS = 15000;
// A model that was busy or too slow is skipped for this long, so later calls don't wait on it again.
const BUSY_COOLDOWN_MS = 5 * 60 * 1000;
// Stop trying other models after this long, so a busy moment ends in a clear error instead of a long wait.
const FALLBACK_BUDGET_MS = 30000;

class AIUnavailableError extends Error {}

function isConfigured() {
  return Boolean(config.gemini.apiKey);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const isOverloaded = (err) => err.status === 503 || err.status === 500 || err.status === 502;
const isTimeout = (err) => err.name === 'TimeoutError' || err.name === 'AbortError';
// Free-tier quotas are per model (e.g. 20 requests/day), so another model may still have room.
const isQuota = (err) => err.status === 429;

// No same-model retries by default: when a model is busy, withModel moves to another model right away.
// (Retrying the same busy model with pauses was the main cause of slow question generation.)
async function request(method, path, body, retries = 0) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await requestOnce(method, path, body);
    } catch (err) {
      if (!isOverloaded(err) || attempt >= retries) throw err;
      await sleep(1000 * 2 ** attempt + Math.random() * 500);
    }
  }
}

async function requestOnce(method, path, body) {
  if (!isConfigured()) throw new AIUnavailableError('GEMINI_API_KEY is not configured');
  const res = await fetch(`${config.gemini.baseUrl}/${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': config.gemini.apiKey },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    const err = new Error(`Gemini API ${res.status}: ${text.slice(0, 300)}`);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

let modelListCache = null;

async function listModels() {
  if (modelListCache) return modelListCache;
  const models = [];
  let pageToken = '';
  do {
    const data = await request('GET', `models?pageSize=1000${pageToken ? `&pageToken=${pageToken}` : ''}`);
    models.push(...(data.models || []));
    pageToken = data.nextPageToken || '';
  } while (pageToken);
  modelListCache = models;
  return models;
}

// Prefer stable flash models, newest first; skip non-chat variants.
function rankChatModels(models) {
  const SKIP = /(image|tts|audio|live|vision|embedding|aqa|thinking-exp|robotics|computer-use|native)/i;
  const version = (name) => parseFloat((name.match(/gemini-(\d+(?:\.\d+)?)/) || [])[1] || 0);
  return models
    .filter((m) => (m.supportedGenerationMethods || []).includes('generateContent'))
    .map((m) => m.name.replace(/^models\//, ''))
    .filter((n) => n.startsWith('gemini') && !SKIP.test(n))
    .sort((a, b) => {
      const score = (n) =>
        (/flash/.test(n) ? 0 : 10) +
        (/lite/.test(n) ? 1 : 0) +
        (/preview|exp/.test(n) ? 5 : 0) +
        (/-\d{3}$|-\d{2}-\d{4}$/.test(n) ? 0.5 : 0);
      return score(a) - score(b) || version(b) - version(a);
    });
}

let activeModel = null;
let standIn = null; // a model used instead of a busy one, until standInUntil
let standInUntil = 0;
let lastAnsweredBy = null; // the model that produced the most recent successful reply

// 404 or 429 (quota used up) → switch model for the rest of this run;
// 503/timeout → use another model for this request only.
async function withModel(fn) {
  const current = standIn && Date.now() < standInUntil ? standIn : activeModel || config.gemini.model;
  const tracked = (model) => fn(model).then((out) => { lastAnsweredBy = model; return out; });
  try {
    return await tracked(current);
  } catch (err) {
    if (isQuota(err)) {
      const ranked = await listModels().then(rankChatModels).catch(() => []);
      // Lighter models usually have bigger free quotas, so try them first.
      const order = [...ranked.filter((n) => /lite/.test(n)), ...ranked.filter((n) => !/lite/.test(n))];
      for (const alt of order.filter((n) => n !== current).slice(0, 3)) {
        try {
          const result = await tracked(alt);
          console.warn(`[gemini] "${current}" is out of quota — switching to "${alt}". Set GEMINI_MODEL=${alt} to make this permanent.`);
          activeModel = alt;
          return result;
        } catch (altErr) {
          if (!isQuota(altErr) && !isOverloaded(altErr) && !isTimeout(altErr) && altErr.status !== 404) throw altErr;
        }
      }
      throw err;
    }
    if (isOverloaded(err) || isTimeout(err)) {
      // Lite models first: they answer in a few seconds and are rarely busy at the same time.
      // (Trying the big flash models first meant two 15-second waits and then an error.)
      const ranked = await listModels().then(rankChatModels).catch(() => []);
      const order = [...ranked.filter((n) => /lite/.test(n)), ...ranked.filter((n) => !/lite/.test(n))];
      const started = Date.now();
      for (const alt of order.filter((n) => n !== current).slice(0, 3)) {
        if (Date.now() - started > FALLBACK_BUDGET_MS) break;
        try {
          const result = await tracked(alt);
          console.warn(`[gemini] "${current}" busy or slow — using "${alt}" for the next few minutes`);
          standIn = alt;
          standInUntil = Date.now() + BUSY_COOLDOWN_MS;
          return result;
        } catch (altErr) {
          if (!isOverloaded(altErr) && !isTimeout(altErr) && altErr.status !== 404) throw altErr;
        }
      }
      throw err;
    }
    if (err.status !== 404 && err.status !== 400) throw err;
    if (err.status === 400 && !/model|not supported|not found/i.test(err.message)) throw err;

    const next = rankChatModels(await listModels()).find((n) => n !== current);
    if (!next) throw err;
    console.warn(`[gemini] model "${current}" unavailable — switching to "${next}". Set GEMINI_MODEL=${next} to make this permanent.`);
    activeModel = next;
    return tracked(next);
  }
}

// One system prompt + one user message → the model's text.
// json: true asks Gemini for a JSON reply (the prompts also ask for JSON only).
async function generate({ systemPrompt, message, temperature = 0.4, json = false }) {
  const data = await withModel((model) =>
    request('POST', `models/${model}:generateContent`, {
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents: [{ role: 'user', parts: [{ text: message }] }],
      generationConfig: { temperature, maxOutputTokens: 2048, ...(json ? { responseMimeType: 'application/json' } : {}) },
    })
  );
  const candidate = data.candidates?.[0];
  const text = candidate?.content?.parts?.filter((p) => !p.thought).map((p) => p.text || '').join('').trim();
  if (!text) {
    const reason = candidate?.finishReason || data.promptFeedback?.blockReason || 'empty response';
    const err = new Error(`Gemini returned no text (${reason})`);
    err.blocked = Boolean(data.promptFeedback?.blockReason) || reason === 'SAFETY';
    throw err;
  }
  return text;
}

function describeError(err) {
  if (err instanceof AIUnavailableError) return 'GEMINI_API_KEY is not set';
  if (err.status === 400 && /API key not valid|API_KEY_INVALID/i.test(err.message)) return 'GEMINI_API_KEY is invalid — create a new key in Google AI Studio';
  if (err.status === 403) return 'The Gemini key is not allowed to use this API (check the key / project in Google AI Studio)';
  if (err.status === 404) return 'No usable Gemini model found for this key';
  if (isOverloaded(err)) return "Google's AI servers are busy right now — please try again in a minute";
  if (err.status === 429) return 'Gemini free-tier quota reached — wait a minute (or a day if the daily limit is used up)';
  if (isTimeout(err)) return 'Gemini is responding slowly right now — please try again in a minute';
  return String(err.message || err).slice(0, 200);
}

// The model currently in use (after any fallback switch).
const currentModel = () => (standIn && Date.now() < standInUntil ? standIn : activeModel || config.gemini.model);
// The model that actually answered the last successful call (after any one-off fallback).
const lastModel = () => lastAnsweredBy;

module.exports = { generate, isConfigured, describeError, rankChatModels, currentModel, lastModel, AIUnavailableError };
