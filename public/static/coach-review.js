const entryId = location.pathname.split('/').pop();
let entry = null;
let highlighted = '';
let traps = [];

const canEdit = () => entry && entry.status === 'waiting';

// Splits text into sentences, keeping every character (so offsets still add up).
function sentences(text) {
  return text.match(/[^.!?\n]+[.!?]*\s*|\n+/g) || [text];
}

// Draws one entry field as clickable sentences, marking the highlighted text (first match only,
// and only in one field). Text nodes only, never HTML.
function renderField(field) {
  const p = document.getElementById(field);
  const text = entry[field];
  p.replaceChildren();
  const otherHasIt = field === 'reasonsText' && highlighted && entry.thoughtText.includes(highlighted);
  const hs = highlighted && !otherHasIt ? text.indexOf(highlighted) : -1;
  const he = hs < 0 ? -1 : hs + highlighted.length;
  let pos = 0;
  for (const s of sentences(text)) {
    const span = el('span', null, 'sentence');
    span.dataset.sentence = s.trim();
    const start = pos;
    const end = pos + s.length;
    // Parts of this sentence before / inside / after the highlight.
    const cut = [start, Math.min(Math.max(hs, start), end), Math.min(Math.max(he, start), end), end];
    for (let k = 0; k < 3; k++) {
      const piece = text.slice(cut[k], cut[k + 1]);
      if (!piece) continue;
      span.append(k === 1 && hs >= 0 ? el('mark', piece) : document.createTextNode(piece));
    }
    p.append(span);
    pos = end;
  }
}

function setHighlight(text) {
  highlighted = text;
  renderField('thoughtText');
  renderField('reasonsText');
  const box = document.getElementById('highlighted');
  box.textContent = text ? `“${text}”` : 'No line highlighted yet.';
  box.classList.toggle('empty-hl', !text);
  document.getElementById('clear-highlight').hidden = !text || !canEdit();
  updateSteps();
}

// The step indicator follows what the coach has filled in.
function updateSteps() {
  const done = {
    highlight: Boolean(highlighted),
    trap: Boolean(document.getElementById('trap').value),
    notice: Boolean(document.getElementById('notice').value.trim()),
    generate: Boolean(entry && (entry.hasQuestion || entry.status !== 'waiting')),
  };
  let currentSet = false;
  for (const li of document.querySelectorAll('#steps li')) {
    const isDone = done[li.dataset.step];
    li.className = isDone ? 'done' : !currentSet ? (currentSet = true, 'current') : '';
  }
}

// The part of the current selection that lies inside one field's text ('' if none).
function selectedTextIn(fieldEl, range) {
  const fr = document.createRange();
  fr.selectNodeContents(fieldEl);
  if (range.compareBoundaryPoints(Range.START_TO_END, fr) <= 0 || range.compareBoundaryPoints(Range.END_TO_START, fr) >= 0) return '';
  const r = range.cloneRange();
  if (r.compareBoundaryPoints(Range.START_TO_START, fr) < 0) r.setStart(fr.startContainer, fr.startOffset);
  if (r.compareBoundaryPoints(Range.END_TO_END, fr) > 0) r.setEnd(fr.endContainer, fr.endOffset);
  return r.toString().trim();
}

let justSelected = 0;

// Turns a selection (mouse drag, triple-click, keyboard, or a long-press on a phone) into the
// highlighted line. A selection that runs past the text is trimmed to the box it is mostly in.
function captureSelection() {
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed || !sel.rangeCount || !canEdit()) return;
  const range = sel.getRangeAt(0);
  const best = ['thoughtText', 'reasonsText']
    .map((f) => ({ f, text: selectedTextIn(document.getElementById(f), range) }))
    .sort((a, b) => b.text.length - a.text.length)[0];
  if (!best.text || !entry[best.f].includes(best.text)) return; // selection somewhere else on the page
  document.getElementById('save-error').textContent = '';
  justSelected = Date.now();
  sel.removeAllRanges();
  setHighlight(best.text);
}

// A plain click on a sentence highlights that whole sentence.
function clickSentence(e) {
  const span = e.target.closest('.sentence');
  if (!span || !canEdit() || Date.now() - justSelected < 400) return;
  const sel = window.getSelection();
  if (sel && !sel.isCollapsed) return; // a drag: captureSelection handles it
  if (span.dataset.sentence) {
    document.getElementById('save-error').textContent = '';
    setHighlight(span.dataset.sentence);
  }
}

function showTrapDefinition() {
  const t = traps.find((x) => x.key === document.getElementById('trap').value);
  document.getElementById('trap-definition').textContent = t
    ? `${t.definition}.`
    : 'Pick the pattern you see in the highlighted line.';
  updateSteps();
}

async function load() {
  const [entryRes, trapRes] = await Promise.all([fetch(`/api/coach/entries/${entryId}`), fetch('/api/coach/traps')]);
  if (!entryRes.ok) throw new Error(entryRes.status === 404 ? 'Entry not found.' : 'Could not load the entry.');
  entry = await entryRes.json();
  traps = await trapRes.json();

  document.getElementById('alias').textContent = entry.learnerAlias;
  for (const n of document.querySelectorAll('.alias-copy')) n.textContent = entry.learnerAlias;
  document.title = `Review ${entry.learnerAlias} · Benefactor`;
  if (entry.pausedForSafety) {
    document.getElementById('paused').hidden = false;
    document.getElementById('entry-meta').textContent = 'This thought was paused by the safety check.';
    return;
  }
  for (const [key, text] of Object.entries(entry.summary.sections)) {
    const dd = document.getElementById(`s-${key}`);
    if (dd) dd.textContent = text;
  }
  document.getElementById('s-generated').textContent = `As of ${new Date(entry.summary.generatedAt).toLocaleString()}, when they wrote this.`;
  document.getElementById('entry-meta').textContent =
    `About ${(SCENARIO_LABELS[entry.scenarioType] || entry.scenarioType).toLowerCase()} · waiting ${waitingTime(entry.createdAt)}. Find the line where the thinking goes off track, then tell the AI what you want them to notice.`;

  const select = document.getElementById('trap');
  for (const t of traps) {
    const label = t.formalName && t.key !== 'other' ? `${t.plainLabel} (${t.formalName})` : t.plainLabel;
    const opt = el('option', label);
    opt.value = t.key;
    select.append(opt);
  }

  if (entry.review) {
    select.value = entry.review.trapKey;
    document.getElementById('notice').value = entry.review.intendedNotice;
    document.getElementById('note').value = entry.review.privateNote || '';
  }
  setHighlight(entry.review ? entry.review.highlightedText : '');
  if (entry.hasQuestion && entry.status === 'waiting') {
    document.getElementById('open-question').hidden = false;
    document.getElementById('open-question-link').href = `/coach/approve/${entryId}`;
    document.getElementById('generate').textContent = '4. Write a new question';
  }
  showTrapDefinition();

  if (entry.status !== 'waiting') {
    for (const c of document.getElementById('review-form').elements) c.disabled = true;
    document.getElementById('sent-banner').hidden = false;
    document.getElementById('sent-link').href = `/coach/approve/${entryId}`;
  }
  document.getElementById('review').hidden = false;
  updateSteps();
}

document.addEventListener('mouseup', captureSelection);
document.addEventListener('touchend', () => setTimeout(captureSelection, 50));
document.addEventListener('keyup', (e) => { if (e.shiftKey) captureSelection(); });
// Phones: a long-press selection changes without mouse events, so also watch the selection itself.
let selTimer = null;
document.addEventListener('selectionchange', () => { clearTimeout(selTimer); selTimer = setTimeout(captureSelection, 700); });
document.addEventListener('click', clickSentence);
document.getElementById('clear-highlight').onclick = () => setHighlight('');
document.getElementById('trap').onchange = showTrapDefinition;
document.getElementById('notice').addEventListener('input', updateSteps);

document.getElementById('review-form').onsubmit = async (e) => {
  e.preventDefault();
  const err = document.getElementById('save-error');
  const ok = document.getElementById('save-ok');
  err.textContent = ''; ok.textContent = '';
  if (!highlighted) { err.textContent = 'Highlight a line first: click a sentence in the Thought or Reasons box above, or select part of it.'; return; }
  const generate = e.submitter && e.submitter.value === 'generate';
  const fields = Object.fromEntries(new FormData(e.target));
  delete fields.action;
  const body = { ...fields, highlightedText: highlighted };
  const buttons = e.target.querySelectorAll('button');
  buttons.forEach((b) => { b.disabled = true; });
  try {
    const res = await fetch(`/api/coach/entries/${entryId}/review`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Could not save the review');
    ok.textContent = generate ? '' : 'Saved. You can come back to it from the queue.';
    if (generate) {
      document.getElementById('generating').hidden = false;
      const gen = await fetch(`/api/coach/entries/${entryId}/question`, { method: 'POST' });
      const genData = await gen.json().catch(() => ({}));
      if (!gen.ok) throw new Error(genData.error || 'Could not generate the question');
      location.href = genData.redirect;
      return;
    }
  } catch (ex) { err.textContent = ex.message; }
  document.getElementById('generating').hidden = true;
  buttons.forEach((b) => { b.disabled = false; });
};

load().catch((ex) => { document.getElementById('load-error').textContent = ex.message; });
