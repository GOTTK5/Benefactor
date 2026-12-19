// Relationship discovery: does sleep or movement tend to go with the learner's mood?
// Worked out from their own check-ins after every save. Plain statistics, no AI.
// A link is only kept when there is enough data and a clear pattern, and every link carries a
// confidence level based on how many days it rests on. It is a pattern, never proof of cause.
const { CheckIn, Relationship } = require('../models');
const { addDays } = require('../utils/dates');

const WINDOW_DAYS = 28; // look back four weeks
const MIN_DAYS = 7; // fewer days than this: no link at all
const MIN_STRENGTH = 0.3; // weaker than this: treated as no link

const PAIRS = [
  { pair: 'sleep → mood', value: (c) => (typeof c.sleepHours === 'number' ? c.sleepHours : null) },
  { pair: 'movement → mood', value: (c) => (typeof c.exercised === 'boolean' ? (c.exercised ? 1 : 0) : null) },
];

// Pearson correlation; null when either side never changes (nothing to compare).
function correlation(xs, ys) {
  const n = xs.length;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) {
    sxy += (xs[i] - mx) * (ys[i] - my);
    sxx += (xs[i] - mx) ** 2;
    syy += (ys[i] - my) ** 2;
  }
  return sxx && syy ? sxy / Math.sqrt(sxx * syy) : null;
}

// More days and a stronger pattern = more confidence.
function confidenceFor(days, strength) {
  const s = Math.abs(strength);
  if (days >= 21 && s >= 0.5) return 'high';
  if (days >= 14 && s >= 0.4) return 'medium';
  return 'low';
}

// checkIns → the links worth showing, strongest first. Pure, so it's easy to test.
function findLinks(checkIns) {
  const links = [];
  for (const { pair, value } of PAIRS) {
    const rows = checkIns.filter((c) => typeof c.mood === 'number' && value(c) != null);
    if (rows.length < MIN_DAYS) continue;
    const r = correlation(rows.map(value), rows.map((c) => c.mood));
    if (r == null || Math.abs(r) < MIN_STRENGTH) continue;
    const strength = Math.round(r * 100) / 100;
    links.push({ pair, strength, direction: r > 0 ? 'positive' : 'negative', daysOfData: rows.length, confidence: confidenceFor(rows.length, r) });
  }
  return links.sort((a, b) => Math.abs(b.strength) - Math.abs(a.strength));
}

// Recomputes the learner's links from the last four weeks up to `date`, replacing old ones.
async function updateRelationships(userId, date) {
  const checkIns = await CheckIn.find({ userId, date: { $gt: addDays(date, -WINDOW_DAYS), $lte: date } }).lean();
  const links = findLinks(checkIns);
  await Relationship.deleteMany({ userId });
  if (links.length) await Relationship.insertMany(links.map((l) => ({ userId, ...l, computedAt: new Date() })));
  return links;
}

module.exports = { findLinks, correlation, confidenceFor, updateRelationships, MIN_DAYS, MIN_STRENGTH };
