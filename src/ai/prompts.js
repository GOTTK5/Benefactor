// Loads the 4 hand-written prompts from /prompts exactly as written (SPEC section 11:
// the app must not invent or change them).
//
// How a prompt file is read:
// - "## System prompt" → the system prompt.
// - "## User message template" → the user message, with {{placeholders}} filled in.
// - Any other "## ..." section (e.g. "## Example", "## Examples") is part of the prompt and is
//   appended to the system prompt word for word, unless its heading says "(not part of the prompt)".
// - Text before the first "## " (title, "Used in" notes) is not sent.
// - In a user message template, a "(...)" note at the end of a line is guidance for us, not the model,
//   and is removed (e.g. "Draft type: {{draftType}}   (first = written alone before coaching; ...)").
const fs = require('fs');
const path = require('path');

const PROMPT_DIR = path.join(__dirname, '..', '..', 'prompts');
const FILES = {
  questionWriter: '1_question_writer.md',
  intentCheck: '2_intent_check.md',
  scorer: '3_scorer.md',
  safetyCheck: '4_safety_check.md',
};

function splitSections(markdown) {
  const sections = [];
  let current = null;
  for (const line of markdown.replace(/\r\n/g, '\n').split('\n')) {
    const m = line.match(/^## (.+?)\s*$/);
    if (m) {
      current = { heading: m[1], lines: [] };
      sections.push(current);
    } else if (current) {
      current.lines.push(line);
    }
  }
  // "---" separators belong to the file layout, not the prompt.
  return sections.map((s) => ({ heading: s.heading, body: s.lines.join('\n').replace(/\n-{3,}\s*$/, '').trim() }));
}

function parsePrompt(markdown, name = 'prompt') {
  const sections = splitSections(markdown);
  const find = (h) => sections.find((s) => s.heading.toLowerCase() === h);
  const system = find('system prompt');
  const template = find('user message template');
  if (!system || !template) throw new Error(`${name}: needs "## System prompt" and "## User message template" sections`);

  const extras = sections.filter(
    (s) => s !== system && s !== template && !/not part of the prompt/i.test(s.heading)
  );
  const systemPrompt = [system.body, ...extras.map((s) => `## ${s.heading}\n\n${s.body}`)].join('\n\n');
  const userTemplate = template.body
    .split('\n')
    .map((line) => (/\{\{\w+\}\}/.test(line) ? line.replace(/\s+\([^()]*\)\s*$/, '') : line))
    .join('\n');
  const placeholders = [...new Set([...userTemplate.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]))];
  return { systemPrompt, userTemplate, placeholders };
}

// Fills {{placeholders}}. Every placeholder must be given (empty string is allowed).
function fill(template, values) {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    if (!(key in values) || values[key] == null) throw new Error(`Missing value for {{${key}}}`);
    return String(values[key]);
  });
}

const cache = {};
function load(key) {
  if (!cache[key]) {
    const file = path.join(PROMPT_DIR, FILES[key]);
    cache[key] = parsePrompt(fs.readFileSync(file, 'utf8'), FILES[key]);
  }
  return cache[key];
}

// → { systemPrompt, message } ready for the model.
function build(key, values) {
  const p = load(key);
  return { systemPrompt: p.systemPrompt, message: fill(p.userTemplate, values) };
}

module.exports = { build, load, parsePrompt, fill, FILES };
