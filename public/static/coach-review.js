const entryId = location.pathname.split('/').pop();
let entry = null;
let highlighted = '';
let traps = [];

// The coach can edit while a round is being prepared (round 1 while waiting, or a follow-up round).
const canEdit = () => entry && entry.workingRound != null;
// The texts that can be highlighted this round: thought + reasons in round 1, their latest version after.
const fields = () => Object.keys(entry.highlightFields || { thoughtText: 1, reasonsText: 1 });
const fieldText = (f) => entry.highlightFields[f];

// Splits text into sentences, keeping every character (so offsets still add up).
function sentences(text) {
  return text.match(/[^.!?\n]+[.!?]*\s*|\n+/g) || [text];
}

// Draws one entry field as clickable sentences, marking the highlighted text (first match only,
// and only in one field). Text nodes only, never HTML.
function renderField(field) {
  const p = document.getElementById(field);
  const text = fieldText(field);
  p.replaceChildren();
  const otherHasIt = field === 'reasonsText' && highlighted && fieldText('thoughtText')?.includes(highlighted);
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
  for (const f of fields()) renderField(f);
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
    generate: Boolean(entry && (entry.hasQuestion || entry.workingRound == null)),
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
  const best = fields()
    .map((f) => ({ f, text: selectedTextIn(document.getElementById(f), range) }))
    .sort((a, b) => b.text.length - a.text.length)[0];
  if (!best.text || !fieldText(best.f).includes(best.text)) return; // selection somewhere else on the page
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

// Thinking tools: one optional pick, shown to the learner under the question.
let tools = [];
function renderTools(selected) {
  const box = document.getElementById('tools');
  const option = (key, title, text) => {
    const label = el('label', null, 'tool-option');
    const input = el('input');
    input.type = 'radio';
    input.name = 'toolKey';
    input.value = key;
    input.checked = (selected || '') === key;
    const body = el('span');
    body.append(el('b', title), el('span', text, 'small muted'));
    label.append(input, body);
    return label;
  };
  box.replaceChildren(option('', 'No tool', 'Just the question.'), ...tools.map((t) => option(t.key, t.title, t.text)));
}

// Coaching so far as a list: one line per trap.
function renderPastTraps(facts) {
  const p = document.getElementById('s-coachingHistory');
  const list = facts && facts.pastTraps;
  if (!list || !list.length) return; // keep the sentence ("This is the first thought…")
  const ul = el('ul', null, 'past-traps');
  for (const t of list) {
    const li = el('li');
    li.append(el('b', t.trapLabel), el('span', ` tagged ${t.count} time${t.count === 1 ? '' : 's'}, last on ${niceDate(`${t.lastDate}T12:00:00`)}`, 'muted'));
    ul.append(li);
  }
  const c = facts.caughtAlone;
  const after = c ? el('p', `Since you started, they spotted their own pattern in ${c.caught} of ${c.of} first versions.`, 'small') : null;
  p.replaceChildren(ul, ...(after ? [after] : []));
}

// Key numbers as chips, plus a tip on how to pitch the question.
function renderFacts(summary) {
  const f = summary.facts;
  const box = document.getElementById('facts');
  box.replaceChildren();
  if (f) {
    const chip = (value, label, pct) => {
      const c = el('span', null, 'fact');
      c.append(el('b', value), document.createTextNode(` ${label}`));
      if (pct != null && pct !== 0) c.append(el('span', ` ${pct > 0 ? '▲' : '▼'} ${Math.abs(Math.round(pct))}%`, pct > 0 ? 'up' : 'down'));
      return c;
    };
    if (f.lowMoodDays) box.append(chip(String(f.lowMoodDays), 'low-mood days in a row'));
    if (f.mood != null) box.append(chip(`${f.mood}/5`, 'mood this week', f.moodPct));
    if (f.sleep != null) box.append(chip(`${f.sleep} h`, 'sleep a night', f.sleepPct));
    if (f.exerciseDays != null) box.append(chip(`${f.exerciseDays} of ${f.daysLogged}`, 'days moving'));
    if (f.caughtAlone) box.append(chip(`${f.caughtAlone.caught} of ${f.caughtAlone.of}`, 'traps spotted on their own'));
  }
  const tip = document.getElementById('tip');
  tip.hidden = !summary.tip;
  tip.textContent = summary.tip ? `How to pitch it: ${summary.tip}` : '';
}

async function load() {
  const [entryRes, trapRes, toolRes] = await Promise.all([fetch(`/api/coach/entries/${entryId}`), fetch('/api/coach/traps'), fetch('/api/coach/tools')]);
  tools = toolRes.ok ? await toolRes.json() : [];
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
  // Rounds: in round 2+, show the earlier rounds and highlight in their latest version.
  const round = entry.workingRound || entry.round;
  if (round > 1) {
    document.getElementById('round-badge').hidden = false;
    document.getElementById('round-badge').textContent = `Round ${round} of up to ${entry.maxRounds}`;
    document.getElementById('history-card').hidden = false;
    roundsTimeline(document.getElementById('history'), entry);
    document.getElementById('first-fields').hidden = true;
    document.getElementById('latest-field').hidden = false;
    document.getElementById('hl-title').textContent = '1. Highlight a line in their latest version';
  }
  renderFacts(entry.summary);

  for (const [key, text] of Object.entries(entry.summary.sections)) {
    const dd = document.getElementById(`s-${key}`);
    if (dd) dd.textContent = text;
  }
  renderPastTraps(entry.summary.facts);
  renderTools(entry.review ? entry.review.toolKey : '');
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
  if (entry.hasQuestion && canEdit()) {
    document.getElementById('open-question').hidden = false;
    document.getElementById('open-question-link').href = `/coach/approve/${entryId}`;
    document.getElementById('generate').textContent = '4. Write a new question';
  }
  showTrapDefinition();

  if (!canEdit()) {
    for (const c of document.getElementById('review-form').elements) c.disabled = true;
    const banner = document.getElementById('sent-banner');
    const [title, text, label, href] =
      entry.status === 'scored' ? ['This thought is finished', 'You confirmed the scores. Nothing more to do here.', 'See the scores', `/coach/score/${entryId}`]
      : entry.status === 'rewritten' ? [`All ${entry.maxRounds} rounds are done`, 'The next step is to finish and check the scores.', 'Go to next step', `/coach/next/${entryId}`]
      : [`Round ${entry.round} question sent`, "They haven't answered yet. You'll see their new version in your queue.", 'See the question', `/coach/approve/${entryId}?round=${entry.round}`];
    banner.querySelector('h2').textContent = title;
    banner.querySelector('p').textContent = text;
    document.getElementById('sent-link').textContent = label;
    document.getElementById('sent-link').href = href;
    banner.hidden = false;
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
