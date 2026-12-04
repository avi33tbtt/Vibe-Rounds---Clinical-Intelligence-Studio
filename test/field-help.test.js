// Row U3.4b1: help sentences for the question set form. Node only. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TEXT_HELP, FIELD_HELP, helpFor } from '../src/field-help.js';
import { TEXT_NAMES, FIELD_NAMES } from '../src/element-form.js';
import { findTerms } from '../scripts/language-audit.js';

test('1. every box of the form has a help sentence and every sentence belongs to a box', () => {
  assert.deepEqual(Object.keys(TEXT_HELP).sort(), [...TEXT_NAMES].sort());
  assert.deepEqual(Object.keys(FIELD_HELP).filter((k) => k !== 'exclusions').sort(), [...FIELD_NAMES].sort());
  for (const n of TEXT_NAMES) assert.equal(helpFor('text', n).sentence, TEXT_HELP[n]);
  for (const n of FIELD_NAMES) assert.equal(helpFor('field', n).sentence, FIELD_HELP[n]);
  assert.equal(helpFor('exclusions').name, 'exclusions');
});

test('2. an unknown box gives nothing, including names that exist on every object', () => {
  for (const n of ['nope', '__proto__', 'constructor', 'toString', '', undefined, 7, null]) {
    assert.equal(helpFor('text', n), undefined);
    assert.equal(helpFor('field', n), undefined);
  }
  assert.equal(helpFor('elsewhere', 'key'), undefined);
});

test('3. the sentences are short plain text: no listed jargon word, no figures, no markup, no advice', () => {
  const all = [...Object.values(TEXT_HELP), ...Object.values(FIELD_HELP)];
  for (const s of all) {
    assert.ok(s.length > 10 && s.length <= 140, s);
    assert.deepEqual(findTerms(s), [], s);
    assert.ok(!/[0-9<>&]/.test(s), s);
    assert.ok(!/\b(should|dose|treat|recommend|normal range)\b/i.test(s), s);
  }
});

test('4. the module is pure and has no import', () => {
  const src = readFileSync(new URL('../src/field-help.js', import.meta.url), 'utf8');
  assert.ok(!/^import /m.test(src));
  assert.ok(!/\b(fetch|localStorage|sessionStorage|Date\.now|Math\.random|document|innerHTML)\b/.test(src));
});
