// Draws a thought's journey as a timeline: first version, then each round's question and new version.
// Used by the coach's "What next?" and Score screens. Text only, never HTML.
function roundsTimeline(list, { thoughtText, reasonsText, history, showCoachNotes = true, forLearner = false }) {
  const L = forLearner
    ? { first: 'Your first version', q: (n) => (n === 1 ? "Your coach's question" : "Your coach's follow-up question"), a: () => 'Your new version' }
    : { first: 'Their first version (before any help)', q: (n) => `Round ${n}: your question`, a: (n) => `Round ${n}: their new version` };
  const items = [];
  const first = el('li', null, 'tl-item tl-first');
  first.append(el('div', L.first, 'tl-label'));
  first.append(el('p', thoughtText, 'quote label-thought'), el('p', reasonsText, 'quote label-reasons'));
  items.push(first);
  for (const r of history) {
    const q = el('li', null, 'tl-item tl-question');
    q.append(el('div', L.q(r.round), 'tl-label'));
    if (showCoachNotes && !forLearner && r.highlightedText) {
      const meta = el('p', null, 'small muted');
      meta.textContent = `Focus line: “${r.highlightedText}” · Trap: ${r.trapLabel} · You wanted them to notice: ${r.intendedNotice}`;
      q.append(meta);
    }
    const box = el('div', null, 'question-box small');
    const lines = Array.isArray(r.questions) ? r.questions : String(r.question || '').split('\n').filter(Boolean);
    for (const line of lines) box.append(el('p', line));
    q.append(box);
    items.push(q);
    if (r.rewrite) {
      const a = el('li', null, 'tl-item tl-answer');
      a.append(el('div', L.a(r.round), 'tl-label'));
      a.append(el('p', typeof r.rewrite === 'string' ? r.rewrite : r.rewrite.text, 'quote tl-rewrite'));
      items.push(a);
    }
  }
  list.replaceChildren(...items);
}
