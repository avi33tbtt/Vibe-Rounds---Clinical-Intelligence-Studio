// Task U2.5a: plain-language error text for every code Studio shows. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parsePlainErrors, lookup, describe, cleanText, UNKNOWN, MAX_TEXT } from '../src/plain-errors.js';
import { findTerms } from '../scripts/language-audit.js';
import { WORKSPACE_REFUSALS } from '../src/workspace.js';
import { ELEMENT_FORM_REFUSALS } from '../src/element-form.js';
import { PATHWAY_FORM_REFUSALS } from '../src/pathway-form.js';
import { RULE_FORM_REFUSALS } from '../src/rule-form.js';
import { RULE_TEST_REFUSALS } from '../src/rule-form-tests.js';
import { COMPOSITION_REFUSALS } from '../src/composition.js';
import { SDK_REFUSALS } from '../vendor/ccis/ccis-sdk.js';
import { M_REFUSALS } from '../vendor/ccis/ccis-market.js';
import { RULES } from '../vendor/ccis/ccis-validator.js';
import { COMPILE_REFUSALS } from '../vendor/ccis/ccis-compile.js';

const raw = JSON.parse(readFileSync(fileURLToPath(new URL('../plain-errors.json', import.meta.url)), 'utf8'));
const parsed = parsePlainErrors(raw);
// Rules added in CCIS after the commit Studio pins (U2.5d found them): the master already has their text so the other apps can copy it; see docs/COMPATIBILITY.md.
const AHEAD_OF_PIN = ['CCIS-V4-019', 'CCIS-V8-008'];
const PUBLISH_CODES = ['unknown-key', 'type-not-publishable']; // the two codes publish-bundle.js writes itself

// Every code Studio can show, taken from the code lists themselves, so a new code without text fails here.
const shownCodes = () => [
  ...WORKSPACE_REFUSALS.map((r) => r.code), ...ELEMENT_FORM_REFUSALS.map((r) => r.code), ...PATHWAY_FORM_REFUSALS.map((r) => r.code),
  ...RULE_FORM_REFUSALS.map((r) => r.code), ...RULE_TEST_REFUSALS.map((r) => r.code), ...COMPOSITION_REFUSALS.map((r) => r.code), ...SDK_REFUSALS.map((r) => r.code),
  ...M_REFUSALS.map((r) => r.id), ...PUBLISH_CODES,
  ...RULES.map((r) => r.ruleId), ...COMPILE_REFUSALS.map((r) => r.code), // U2.5c: every check the panel can report and every build refusal
];

test('1 the shipped file parses with no errors and is marked draft', () => {
  assert.equal(parsed.errors, undefined, JSON.stringify(parsed.errors));
  assert.equal(parsed.status, 'draft-unreviewed');
});

test('2 every code in the Studio and shared-library code lists has an entry, and no entry is left over', () => {
  const codes = shownCodes();
  assert.ok(codes.length >= 160, `only ${codes.length} codes were read`);
  assert.deepEqual(codes.filter((c) => !lookup(parsed, c)), []);
  const known = new Set([...codes, ...AHEAD_OF_PIN]);
  assert.deepEqual(parsed.entries.map((e) => e.code).filter((c) => !known.has(c)), []);
  // A code listed as ahead of the pin must not be in the vendored list: when the pin moves past it, remove it from AHEAD_OF_PIN.
  assert.deepEqual(AHEAD_OF_PIN.filter((c) => codes.includes(c)), []);
  assert.deepEqual(AHEAD_OF_PIN.filter((c) => !lookup(parsed, c)), []);
});

test('3 every entry has what, why and next, each one short sentence ending in a full stop', () => {
  for (const e of parsed.entries) for (const k of ['what', 'why', 'next']) {
    assert.match(e[k], /[.]$/, `${e.code}.${k}`);
    assert.ok(e[k].length <= MAX_TEXT && !e[k].endsWith('...'), `${e.code}.${k} was cut`);
  }
});

test('4 the text uses the plain names: no listed jargon word, no markup, no figures, no treatment words', () => {
  for (const e of parsed.entries) {
    const all = `${e.what} ${e.why} ${e.next}`;
    assert.deepEqual(findTerms(all), [], e.code);
    assert.doesNotMatch(all, /[<>&]/, e.code);
    if (e.code !== 'R-011') assert.doesNotMatch(all, /\d/, `${e.code} has a figure`); // R-011 states the 20-rule limit of the form
    assert.doesNotMatch(all, /\b(dose|dosage|prescribe|treat(ment)?|diagnos\w*|recommend\w*|mg|mmol)\b/i, e.code);
  }
});

test('5 a known code gives three parts and a details line that keeps the code', () => {
  const d = describe(parsed, 'W-004');
  assert.equal(d.known, true);
  assert.match(d.what, /fingerprint/);
  assert.equal(d.details, 'Code: W-004');
  assert.ok(d.why && d.next);
});

test('6 an unknown, missing or hostile code is still shown safely, as stored, with the general sentence', () => {
  for (const c of ['X-999', undefined, null, 42, '__proto__', 'constructor', 'toString']) {
    const d = describe(parsed, c);
    assert.equal(d.known, false);
    assert.equal(d.what, UNKNOWN.what);
  }
  assert.equal(describe(parsed, undefined).details, 'No code was given.');
  assert.equal(describe(parsed, 'X-999').details, 'Code: X-999');
  const h = describe(parsed, '<img src=x onerror=alert(1)>\u0000\n' + 'A'.repeat(500));
  assert.ok(h.details.length <= MAX_TEXT + 'Code: '.length + 3);
  assert.doesNotMatch(h.details, /[\u0000\n]/);
});

test('7 a bad file is refused and not repaired', () => {
  const bad = (f) => assert.ok(parsePlainErrors(f).errors.length > 0);
  bad(null); bad({}); bad({ format: 'x', entries: [] }); bad({ ...raw, entries: [] });
  bad({ ...raw, entries: [raw.entries[0], raw.entries[0]] });
  bad({ ...raw, entries: [{ ...raw.entries[0], why: '' }] });
  bad({ ...raw, entries: [{ ...raw.entries[0], code: ' E-001' }] });
  bad({ ...raw, entries: ['E-001'] });
});

test('8 markup in a text stays text and control characters become spaces (views use textContent)', () => {
  const p = parsePlainErrors({ ...raw, entries: [{ code: 'T-1', what: '<b>x</b>\u0007y.', why: 'Why.', next: 'Next.' }] });
  assert.equal(p.entries[0].what, '<b>x</b> y.');
  assert.equal(cleanText('a'.repeat(300)).length, MAX_TEXT + 3);
});

test('9 a warning rule says it does not stop the build; an error rule never says so', () => {
  for (const r of RULES) {
    const e = lookup(parsed, r.ruleId);
    const soft = /does not stop the build|Nothing to do/.test(`${e.why} ${e.next}`);
    if (r.severity === 'warning') assert.ok(soft, r.ruleId);
    else assert.ok(!soft, r.ruleId);
  }
});

test('10 the codes keep their ids: this file changes wording only', () => {
  assert.deepEqual(parsed.entries.filter((e) => /^[EPRCW]-\d{3}$/.test(e.code)).length, 3 + 11 + 13 + 4 + 7);
});
