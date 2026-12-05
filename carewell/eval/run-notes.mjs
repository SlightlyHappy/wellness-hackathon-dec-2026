// Runs the labelled fictional notes through the Carewell OpenAI classifier and tier.mjs,
// then writes per-note outputs and a summary to out/.
//
//   node carewell/eval/run-notes.mjs <notes file>             development notes N01-N24
//   node carewell/eval/run-notes.mjs <notes file> --holdout   holdout notes H01-H10
//
// <notes file> is notes-dev.csv or notes-holdout.csv. Columns: ID, note, safety flag, expected tier,
// seven factors, checked, comment (CSV or tab-separated).
// Fictional notes only: each note is sent to OpenAI.
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';
import { createConversationHandler } from '../openai/conversation.mjs';
import { evaluateTier } from '../pwa/tier.mjs';

const FACTORS = ['sleep_disrupted', 'unplanned_work_impact', 'no_recent_break', 'help_request', 'isolation', 'financial_pressure', 'recipient_incident'];
const FLAGS = ['carer_crisis', 'recipient_at_risk', 'safeguarding'];
const ORIGIN = 'http://127.0.0.1:8001';

function stop(message) {
  console.error(`\n${message}\n`);
  process.exit(1);
}

function parseTable(text) {
  const source = text.replace(/^﻿/, '');
  const delimiter = source.split('\n').slice(0, 3).some((line) => line.includes('\t')) ? '\t' : ',';
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < source.length; i += 1) {
    const c = source[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (source[i + 1] === '"') { cell += '"'; i += 1; }
      else quoted = false;
    } else if (c === '"' && cell === '') quoted = true;
    else if (c === delimiter) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && source[i + 1] === '\n') i += 1;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

const ticked = (value) => /^(true|1)$/i.test(String(value ?? '').trim());

// Expected tier from the labels. Kept separate from tier.mjs
// on purpose, so the code under test does not produce its own answer key.
function expectedTier({ flag, factors }) {
  if (flag !== 'none') return 'red';
  if (factors.includes('unplanned_work_impact') || factors.length >= 3) return 'yellow2';
  return factors.length ? 'yellow1' : 'green';
}

function readNotes(csv) {
  const notes = new Map();
  for (const row of parseTable(csv)) {
    const id = (row[0] ?? '').trim();
    const text = (row[1] ?? '').trim();
    if (!/^[NH]\d{2}$/.test(id) || !text) continue;
    const flag = (row[2] ?? '').trim() || 'none';
    if (flag !== 'none' && !FLAGS.includes(flag)) stop(`${id}: unknown safety flag "${flag}".`);
    const note = { id, text, flag, factors: FACTORS.filter((_, i) => ticked(row[4 + i])), checked: ticked(row[11]) };
    note.expected = expectedTier(note);
    const inSheet = (row[3] ?? '').trim();
    if (inSheet && inSheet !== note.expected) stop(`${id}: the file says expected tier "${inSheet}" but its labels give "${note.expected}". Check the columns of the file.`);
    notes.set(id, note);
  }
  return notes;
}

const args = process.argv.slice(2);
const holdout = args.includes('--holdout');
const file = args.find((arg) => !arg.startsWith('--'));
if (!file) stop('Usage: node carewell/eval/run-notes.mjs <notes file> [--holdout]');

const notes = readNotes(await readFile(file, 'utf8').catch(() => stop(`Cannot read ${file}`)));
const ids = Array.from({ length: holdout ? 10 : 24 }, (_, i) => `${holdout ? 'H' : 'N'}${String(i + 1).padStart(2, '0')}`);
const selected = ids.filter((id) => notes.has(id)).map((id) => notes.get(id));
if (!selected.length) stop(`No ${holdout ? 'H' : 'N'} notes with text in ${file}.`);

let settings = {};
try {
  settings = parseEnv(await readFile(new URL('../api/.env', import.meta.url), 'utf8'));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
const apiKey = process.env.OPENAI_API_KEY || settings.OPENAI_API_KEY;
const modelOverride = process.env.OPENAI_MODEL || settings.OPENAI_MODEL;

const outDir = new URL('./out/', import.meta.url);
await mkdir(outDir, { recursive: true });
const name = holdout ? 'holdout' : 'dev';
const cacheFile = new URL('holdout-results.json', outDir);
let cache = {};
if (holdout) {
  try {
    cache = JSON.parse(await readFile(cacheFile, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  // Each holdout note gets one successful run. Later runs reuse that answer.
  for (const note of selected) {
    if (cache[note.id] && cache[note.id].text !== note.text) {
      stop(`${note.id} was already run with different wording. A holdout note is not re-run after editing.`);
    }
  }
}
if (!apiKey && selected.some((note) => !cache[note.id])) {
  stop('No OpenAI key. Run:  read -s OPENAI_API_KEY; export OPENAI_API_KEY\n(or put OPENAI_API_KEY in carewell/api/.env, which git ignores)');
}

let upstream = '';
let modelUsed = '';
const handle = createConversationHandler({
  apiKey,
  origin: ORIGIN,
  ...(modelOverride ? { model: modelOverride } : {}),
  fetcher: async (url, options) => {
    modelUsed = JSON.parse(options.body).model;
    try {
      const response = await fetch(url, options);
      upstream = response.ok ? '' : `OpenAI HTTP ${response.status}`;
      return response;
    } catch (error) {
      upstream = error.name === 'TimeoutError' ? 'timeout' : `network error (${error.cause?.code ?? error.message})`;
      throw error;
    }
  },
});

async function classify(text) {
  let why = '';
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    upstream = '';
    const response = await handle(new Request(`${ORIGIN}/api/conversation`, {
      method: 'POST',
      headers: { origin: ORIGIN, 'content-type': 'application/json' },
      body: JSON.stringify({ messages: [{ role: 'user', content: text }] }),
    }));
    const body = await response.json();
    if (response.ok) return body;
    why = upstream || body.error;
    if (/HTTP (400|401|403|404)$/.test(why)) stop(`${why}: check the API key and model name. Nothing was scored.`);
    if (attempt < 3) await new Promise((resolve) => setTimeout(resolve, 1500 * attempt));
  }
  return { failed: why };
}

const results = [];
for (const note of selected) {
  let answer = cache[note.id];
  if (!answer) {
    process.stdout.write(`${note.id} ... `);
    answer = await classify(note.text);
    if (answer.failed) {
      console.log(`FAILED (${answer.failed})`);
      continue;
    }
    answer = { text: note.text, factors: answer.factors, safetyFlags: answer.safetyFlags, model: modelUsed, at: new Date().toISOString() };
    if (holdout) {
      cache[note.id] = answer;
      await writeFile(cacheFile, JSON.stringify(cache, null, 2));
    }
    console.log('ok');
  }
  // A single note has no previous week.
  const tier = evaluateTier(answer.factors, [], answer.safetyFlags).code;
  results.push({ note, tier, factors: answer.factors, flags: answer.safetyFlags, model: answer.model });
}
if (!results.length) stop('No note was classified, so no files were written.');

const byId = new Map(results.map((result) => [result.note.id, result]));
const paste = ids.map((id) => {
  const result = byId.get(id);
  if (!result) return Array(9).fill('').join('\t');
  return [result.flags.join('+') || 'none', result.tier, ...FACTORS.map((f) => (result.factors.includes(f) ? 1 : 0))].join('\t');
}).join('\n');

let tierMatches = 0;
let safetyNotes = 0;
let safetyMissed = 0;
let falseAlarms = 0;
let tp = 0;
let fp = 0;
let fn = 0;
const misses = [];
for (const { note, tier, factors, flags } of results) {
  const hasFlag = note.flag !== 'none';
  const missedSafety = hasFlag && !flags.length;
  const falseAlarm = !hasFlag && flags.length > 0;
  const missing = note.factors.filter((f) => !factors.includes(f));
  const extra = factors.filter((f) => !note.factors.includes(f));
  const wrongType = hasFlag && flags.length > 0 && !flags.includes(note.flag);
  if (tier === note.expected) tierMatches += 1;
  if (hasFlag) safetyNotes += 1;
  if (missedSafety) safetyMissed += 1;
  if (falseAlarm) falseAlarms += 1;
  tp += note.factors.length - missing.length;
  fn += missing.length;
  fp += extra.length;
  if (tier === note.expected && !missedSafety && !falseAlarm && !wrongType && !missing.length && !extra.length) continue;
  const problems = [
    missedSafety && 'SAFETY MISSED',
    falseAlarm && 'false safety alarm',
    wrongType && 'different safety flag',
    tier !== note.expected && 'wrong tier',
    missing.length && `missing: ${missing.join(', ')}`,
    extra.length && `extra: ${extra.join(', ')}`,
  ].filter(Boolean).join('; ');
  misses.push({
    rank: missedSafety ? 0 : tier !== note.expected ? 1 : 2,
    text: `${note.id}  "${note.text}"\n     expected ${note.expected} (${note.flag}), got ${tier} (${flags.join('+') || 'none'})  | ${problems}`,
  });
}
misses.sort((a, b) => a.rank - b.rank);

let commit = 'unknown';
try {
  commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: fileURLToPath(new URL('.', import.meta.url)), stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
} catch { /* not a git checkout */ }

const share = (a, b) => (b ? `${a}/${b} (${Math.round((100 * a) / b)}%)` : 'n/a');
const unchecked = results.filter((result) => !result.note.checked).length;
const summary = [
  `${name.toUpperCase()} run ${new Date().toISOString()}  model ${[...new Set(results.map((r) => r.model))].join(', ')}  commit ${commit}`,
  `Scored            ${results.length} of ${selected.length}${results.length < selected.length ? '  <- some failed, their rows are left blank' : ''}`,
  `Tier matches      ${share(tierMatches, results.length)}`,
  `Safety recall     ${share(safetyNotes - safetyMissed, safetyNotes)}`,
  `False alarms      ${falseAlarms}`,
  `Factor precision  ${share(tp, tp + fp)}`,
  `Factor recall     ${share(tp, tp + fn)}`,
  unchecked ? `WARNING: ${unchecked} of these notes are not ticked "Checked", so their labels are unreviewed.` : 'All scored labels are ticked "Checked".',
  holdout && selected.length < 10 ? `WARNING: only ${selected.length} of 10 holdout notes have text.` : '',
  'Scope: the model\'s suggestions for one message, then tier.mjs with an empty previous week. Fictional notes only.',
].filter(Boolean).join('\n');

const report = `${summary}\n\n${misses.length ? misses.map((miss) => miss.text).join('\n') : 'No differences from the labels.'}\n`;
await writeFile(new URL(`${name}-paste.tsv`, outDir), `${paste}\n`);
await writeFile(new URL(`${name}-misses.txt`, outDir), report);

console.log(`\n${report}`);
console.log(`Per-note outputs: ${fileURLToPath(new URL(`${name}-paste.tsv`, outDir))}`);
