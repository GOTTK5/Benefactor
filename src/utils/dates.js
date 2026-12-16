// Dates are "YYYY-MM-DD" strings in the app's timezone (same approach as the Twin project).
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isValidDateString(str) {
  if (typeof str !== 'string' || !DATE_RE.test(str)) return false;
  const d = new Date(`${str}T00:00:00Z`);
  return !isNaN(d) && d.toISOString().slice(0, 10) === str;
}

function getLocalDateString(timezone, instant = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(instant);
}

function addDays(dateStr, n) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// 0 = Monday ... 6 = Sunday
function weekdayIndex(dateStr) {
  return (new Date(`${dateStr}T00:00:00Z`).getUTCDay() + 6) % 7;
}

function weekStartOf(dateStr) {
  return addDays(dateStr, -weekdayIndex(dateStr));
}

// "2026-12-14" → "Mon 14 Dec"
function shortDate(dateStr) {
  return new Date(`${dateStr}T00:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
}

module.exports = { isValidDateString, getLocalDateString, addDays, weekdayIndex, weekStartOf, shortDate };
