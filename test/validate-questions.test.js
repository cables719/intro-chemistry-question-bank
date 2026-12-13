'use strict';

// First automated validation for the question bank. Runs with `node --test`
// (Node 18+), no npm dependencies. Each test encodes one invariant the nine
// topic files and their manifest must satisfy; a failure names the offending
// record so a future edit is cheap to track down.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const QUESTIONS_DIR = path.join(__dirname, '..', 'questions');
const TOPIC_FILES = fs
  .readdirSync(QUESTIONS_DIR)
  .filter((f) => f.endsWith('.json') && f !== 'manifest.json')
  .sort();

const KNOWN_TYPES = ['mc', 'typed', 'workout'];
const KNOWN_DIFFICULTY = ['warmup', 'medium', 'challenging'];
const KNOWN_ANSWER_KIND = ['number', 'name', 'charge', 'formula'];
const ID_RE = /^chem-[a-z]+-[0-9a-f]{12}$/;
const VISUAL_KEYS = ['visual', 'comparisonVisual', 'modelVisual'];
const REQUIRED_STRING_FIELDS = ['prompt', 'answer', 'explanation'];

// Load every record once, keeping its topic and source file for error messages.
const records = [];
const rawText = {};
for (const file of TOPIC_FILES) {
  const topic = file.replace(/\.json$/, '');
  const text = fs.readFileSync(path.join(QUESTIONS_DIR, file), 'utf8');
  rawText[file] = text;
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch (err) {
    parsed = null;
    test(`${file}: parses as JSON`, () => {
      assert.fail(`invalid JSON: ${err.message}`);
    });
    continue;
  }
  test(`${file}: parses as JSON`, () => {
    assert.ok(true);
  });
  test(`${file}: is a JSON array`, () => {
    assert.ok(Array.isArray(parsed), 'topic file must be a JSON array');
  });
  if (Array.isArray(parsed)) {
    for (const rec of parsed) records.push({ topic, file, rec });
  }
}

const byId = new Map();
for (const { rec } of records) {
  if (rec && typeof rec.id === 'string') byId.set(rec.id, (byId.get(rec.id) || 0) + 1);
}

test('every record has the required, non-empty fields', () => {
  const problems = [];
  for (const { topic, file, rec } of records) {
    const id = rec.id || `(unknown id in ${file})`;
    for (const field of ['id', 'topic', 'type', ...REQUIRED_STRING_FIELDS]) {
      const value = rec[field];
      if (typeof value !== 'string' || value.trim().length === 0) {
        problems.push(`${id} [${topic}]: "${field}" must be a non-empty string`);
      }
    }
    if (!Array.isArray(rec.solution) || rec.solution.length === 0) {
      problems.push(`${id} [${topic}]: "solution" must be a non-empty array`);
    } else if (!rec.solution.every((s) => typeof s === 'string' && s.trim().length > 0)) {
      problems.push(`${id} [${topic}]: "solution" entries must be non-empty strings`);
    }
  }
  assert.equal(problems.length, 0, problems.join('\n'));
});

test('ids are well-formed and globally unique', () => {
  const problems = [];
  for (const { topic, rec } of records) {
    if (!ID_RE.test(rec.id)) {
      problems.push(`${rec.id} [${topic}]: id must match chem-<topic>-<12 hex chars>`);
    }
  }
  for (const [id, count] of byId) {
    if (count > 1) problems.push(`${id}: duplicated ${count} times across the bank`);
  }
  assert.equal(problems.length, 0, problems.join('\n'));
});

test('topic field matches the source file', () => {
  const problems = [];
  for (const { topic, rec } of records) {
    if (rec.topic !== topic) {
      problems.push(`${rec.id}: record topic "${rec.topic}" does not match file "${topic}"`);
    }
  }
  assert.equal(problems.length, 0, problems.join('\n'));
});

test('type, difficulty, and answerKind use known values', () => {
  const problems = [];
  for (const { topic, rec } of records) {
    if (!KNOWN_TYPES.includes(rec.type)) {
      problems.push(`${rec.id} [${topic}]: unknown type "${rec.type}"`);
    }
    if (rec.difficulty !== undefined && !KNOWN_DIFFICULTY.includes(rec.difficulty)) {
      problems.push(`${rec.id} [${topic}]: unknown difficulty "${rec.difficulty}"`);
    }
    if (rec.answerKind !== undefined && !KNOWN_ANSWER_KIND.includes(rec.answerKind)) {
      problems.push(`${rec.id} [${topic}]: unknown answerKind "${rec.answerKind}"`);
    }
  }
  assert.equal(problems.length, 0, problems.join('\n'));
});

test('multiple-choice records are well-formed', () => {
  const problems = [];
  for (const { topic, rec } of records) {
    if (rec.type !== 'mc') continue;
    if (!Array.isArray(rec.choices) || rec.choices.length < 2) {
      problems.push(`${rec.id} [${topic}]: "choices" needs at least two entries`);
      continue;
    }
    if (!rec.choices.every((c) => typeof c === 'string' && c.trim().length > 0)) {
      problems.push(`${rec.id} [${topic}]: every choice must be a non-empty string`);
    }
    if (new Set(rec.choices).size !== rec.choices.length) {
      problems.push(`${rec.id} [${topic}]: choices must be unique`);
    }
    if (!rec.choices.includes(rec.answer)) {
      problems.push(`${rec.id} [${topic}]: "answer" is not one of the choices`);
    }
    if (rec.choiceNotes) {
      for (const key of Object.keys(rec.choiceNotes)) {
        if (!rec.choices.includes(key)) {
          problems.push(`${rec.id} [${topic}]: choiceNote "${key}" does not match any choice`);
        } else if (typeof rec.choiceNotes[key] !== 'string' || rec.choiceNotes[key].trim().length === 0) {
          problems.push(`${rec.id} [${topic}]: choiceNote "${key}" must be a non-empty string`);
        }
      }
    }
  }
  assert.equal(problems.length, 0, problems.join('\n'));
});

test('workout rubrics are non-empty and only appear on workouts', () => {
  const problems = [];
  for (const { topic, rec } of records) {
    if (rec.rubric === undefined) continue;
    if (rec.type !== 'workout') {
      problems.push(`${rec.id} [${topic}]: "rubric" only belongs on a workout`);
    }
    if (!Array.isArray(rec.rubric) || rec.rubric.length === 0) {
      problems.push(`${rec.id} [${topic}]: "rubric" must be a non-empty array`);
    } else if (!rec.rubric.every((s) => typeof s === 'string' && s.trim().length > 0)) {
      problems.push(`${rec.id} [${topic}]: "rubric" entries must be non-empty strings`);
    }
  }
  assert.equal(problems.length, 0, problems.join('\n'));
});

test('numeric grading objects are well-formed', () => {
  const problems = [];
  for (const { topic, rec } of records) {
    const n = rec.numeric;
    if (n === undefined) continue;
    if (typeof n.value !== 'number' || !Number.isFinite(n.value)) {
      problems.push(`${rec.id} [${topic}]: numeric.value must be a finite number`);
    }
    if (typeof n.tolerance !== 'number' || !Number.isFinite(n.tolerance) || n.tolerance < 0) {
      problems.push(`${rec.id} [${topic}]: numeric.tolerance must be a finite number >= 0`);
    }
    if (n.units !== undefined) {
      if (!Array.isArray(n.units) || n.units.length === 0) {
        problems.push(`${rec.id} [${topic}]: numeric.units must be a non-empty array`);
      } else if (!n.units.every((u) => typeof u === 'string' && u.trim().length > 0)) {
        problems.push(`${rec.id} [${topic}]: numeric.units entries must be non-empty strings`);
      }
    }
    if (n.sigFigs !== undefined && (!Number.isInteger(n.sigFigs) || n.sigFigs < 1)) {
      problems.push(`${rec.id} [${topic}]: numeric.sigFigs must be a positive integer`);
    }
    if (n.decimalPlaces !== undefined && (!Number.isInteger(n.decimalPlaces) || n.decimalPlaces < 0)) {
      problems.push(`${rec.id} [${topic}]: numeric.decimalPlaces must be a non-negative integer`);
    }
    if (n.species !== undefined) {
      if (!Array.isArray(n.species)) {
        problems.push(`${rec.id} [${topic}]: numeric.species must be an array`);
      } else if (!n.species.every((s) => typeof s === 'string' && s.trim().length > 0)) {
        problems.push(`${rec.id} [${topic}]: numeric.species entries must be non-empty strings`);
      }
    }
  }
  assert.equal(problems.length, 0, problems.join('\n'));
});

test('answerKind agrees with its grading object', () => {
  const problems = [];
  for (const { topic, rec } of records) {
    const hasNumeric = rec.numeric !== undefined;
    const hasAccepts = Array.isArray(rec.accepts);
    if (rec.answerKind === 'number' && !hasNumeric) {
      problems.push(`${rec.id} [${topic}]: answerKind "number" requires a numeric grading object`);
    }
    if (hasNumeric && rec.answerKind !== 'number') {
      problems.push(`${rec.id} [${topic}]: a numeric grading object requires answerKind "number"`);
    }
    if (rec.answerKind === 'charge' && !hasAccepts) {
      problems.push(`${rec.id} [${topic}]: answerKind "charge" requires an "accepts" list`);
    }
    if (hasAccepts && !rec.accepts.every((a) => typeof a === 'string')) {
      problems.push(`${rec.id} [${topic}]: "accepts" entries must be strings`);
    }
  }
  assert.equal(problems.length, 0, problems.join('\n'));
});

test('visual fields, when present, are SVG strings', () => {
  const problems = [];
  for (const { topic, rec } of records) {
    for (const key of VISUAL_KEYS) {
      const value = rec[key];
      if (value === undefined) continue;
      if (typeof value !== 'string' || !value.trim().startsWith('<svg')) {
        problems.push(`${rec.id} [${topic}]: "${key}" must be an SVG string`);
      }
    }
  }
  assert.equal(problems.length, 0, problems.join('\n'));
});

test('manifest counts, bytes, and checksums agree with the topic files', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(QUESTIONS_DIR, 'manifest.json'), 'utf8'));
  const problems = [];
  const seen = new Set();
  let total = 0;

  for (const entry of manifest.topics) {
    seen.add(entry.topic);
    const abs = path.resolve(path.join(__dirname, '..', entry.path));
    if (!fs.existsSync(abs)) {
      problems.push(`manifest lists "${entry.topic}" at missing path ${entry.path}`);
      continue;
    }
    // Hash the line-ending-normalized content so the check is platform-stable
    // regardless of a developer's git autocrlf setting.
    const raw = fs.readFileSync(abs);
    const lf = Buffer.from(raw.toString('utf8').replace(/\r\n/g, '\n'));
    const data = JSON.parse(lf.toString('utf8'));
    const sha = crypto.createHash('sha256').update(lf).digest('hex');

    if (data.length !== entry.questions) {
      problems.push(`${entry.topic}: manifest count ${entry.questions} != file ${data.length}`);
    }
    if (lf.length !== entry.bytes) {
      problems.push(`${entry.topic}: manifest bytes ${entry.bytes} != file ${lf.length}`);
    }
    if (sha !== entry.sha256) {
      problems.push(`${entry.topic}: manifest sha256 ${entry.sha256} != file ${sha}`);
    }
    total += data.length;
  }

  const missingFromManifest = TOPIC_FILES.map((f) => f.replace(/\.json$/, '')).filter((t) => !seen.has(t));
  if (missingFromManifest.length > 0) {
    problems.push(`topic files absent from manifest: ${missingFromManifest.join(', ')}`);
  }
  if (total !== manifest.questions) {
    problems.push(`manifest total ${manifest.questions} != sum of files ${total}`);
  }
  assert.equal(problems.length, 0, problems.join('\n'));
});