// Section 7a. Fixed lists only, never free text, so occupation can't identify B.
const OCCUPATIONS = {
  student: ['college', 'postgraduate'],
  working: ['IT', 'healthcare', 'education', 'business', 'government', 'other'],
  job_seeking: ['fresher', 'career_change'],
  other: [], // no detail options
};

function isValidOccupation(category, detail) {
  if (!Object.prototype.hasOwnProperty.call(OCCUPATIONS, category)) return false;
  const details = OCCUPATIONS[category];
  if (details.length === 0) return detail == null || detail === '';
  return details.includes(detail);
}

module.exports = { OCCUPATIONS, isValidOccupation };
