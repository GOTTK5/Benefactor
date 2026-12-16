// Small helpers shared by the coach pages.
const SCENARIO_LABELS = { study: 'Study', work: 'Work', relationship: 'Relationship', money: 'Money', other: 'Other' };

function waitingTime(createdAt) {
  const mins = Math.max(0, Math.floor((Date.now() - new Date(createdAt)) / 60000));
  if (mins < 60) return `${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} h ${mins % 60} min`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? '' : 's'}`;
}

function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (className) node.className = className;
  return node;
}
