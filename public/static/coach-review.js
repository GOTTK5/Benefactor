const entryId = location.pathname.split('/').pop();
let entry = null;
let highlighted = '';
let traps = [];

// Draws one entry field, marking the highlighted text (first match only). Text nodes only, never HTML.
function renderField(field) {
  const p = document.getElementById(field);
  const text = entry[field];
  p.replaceChildren();
  const i = highlighted ? text.indexOf(highlighted) : -1;
  const otherHasIt = field === 'reasonsText' && entry.thoughtText.includes(highlighted);
  if (i < 0 || otherHasIt) { p.textContent = text; return; }
  p.append(document.createTextNode(text.slice(0, i)), el('mark', highlighted), document.createTextNode(text.slice(i + highlighted.length)));
}

function setHighlight(text) {
  highlighted = text;
  renderField('thoughtText');
  renderField('reasonsText');
  const box = document.getElementById('highlighted');
  box.textContent = text || 'Nothing selected yet.';
  box.classList.toggle('muted', !text);
  document.getElementById('clear-highlight').hidden = !text;
}

// Turns a mouse/keyboard selection inside one entry field into the highlighted line.
function captureSelection() {
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed || !entry) return;
  const fieldOf = (node) => node && (node.nodeType === 1 ? node : node.parentElement)?.closest('[data-field]');
  const a = fieldOf(sel.anchorNode);
  const b = fieldOf(sel.focusNode);
  if (!a && !b) return; // selection somewhere else on the page
  const err = document.getElementById('save-error');
  if (a !== b) { err.textContent = 'Select text from the thought or the reasons, not both.'; return; }
  const text = sel.toString().trim();
  if (!text || !entry[a.dataset.field].includes(text)) return;
  err.textContent = '';
  sel.removeAllRanges();
  setHighlight(text);
}

function showTrapDefinition() {
  const t = traps.find((x) => x.key === document.getElementById('trap').value);
  document.getElementById('trap-definition').textContent = t ? t.definition : '';
}

async function load() {
  const [entryRes, trapRes] = await Promise.all([fetch(`/api/coach/entries/${entryId}`), fetch('/api/coach/traps')]);
  if (!entryRes.ok) throw new Error(entryRes.status === 404 ? 'Entry not found.' : 'Could not load the entry.');
  entry = await entryRes.json();
  traps = await trapRes.json();

  document.getElementById('alias').textContent = entry.learnerAlias;
  document.title = `Review ${entry.learnerAlias}`;
  if (entry.pausedForSafety) {
    document.getElementById('paused').hidden = false;
    return;
  }
  for (const [key, text] of Object.entries(entry.summary.sections)) {
    const dd = document.getElementById(`s-${key}`);
    if (dd) dd.textContent = text;
  }
  document.getElementById('s-generated').textContent = `Summary as of ${new Date(entry.summary.generatedAt).toLocaleString()}`;
  document.getElementById('entry-meta').textContent =
    `${SCENARIO_LABELS[entry.scenarioType] || entry.scenarioType} · waiting ${waitingTime(entry.createdAt)}`;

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
  if (entry.hasQuestion) {
    document.getElementById('open-question').hidden = false;
    document.getElementById('open-question-link').href = `/coach/approve/${entryId}`;
    document.getElementById('generate').textContent = 'Save and regenerate question';
  }
  showTrapDefinition();

  if (entry.status !== 'waiting') {
    for (const c of document.getElementById('review-form').elements) c.disabled = true;
    document.getElementById('save-ok').textContent = 'The question for this entry has been sent. The review can no longer change.';
  }
  document.getElementById('review').hidden = false;
}

document.addEventListener('mouseup', captureSelection);
document.addEventListener('keyup', (e) => { if (e.shiftKey) captureSelection(); });
document.getElementById('clear-highlight').onclick = () => setHighlight('');
document.getElementById('trap').onchange = showTrapDefinition;

document.getElementById('review-form').onsubmit = async (e) => {
  e.preventDefault();
  const err = document.getElementById('save-error');
  const ok = document.getElementById('save-ok');
  err.textContent = ''; ok.textContent = '';
  if (!highlighted) { err.textContent = 'Select a line from the entry first.'; return; }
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
    ok.textContent = 'Review saved.';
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
