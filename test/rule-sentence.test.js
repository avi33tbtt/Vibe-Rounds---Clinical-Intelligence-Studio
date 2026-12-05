// Row U3.4d1: the plain sentence for a record check. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ruleSentence, UNKNOWN_SENTENCE } from '../src/rule-sentence.js';
import { addRule, FORM_RULE_KINDS } from '../src/rule-form-rules.js';
import { newRuleForm } from '../src/rule-form.js';

const ref = (id) => ({ ref: 'input', id });
const missing = (id, severity = 'info') => ({ id: 'r1', kind: 'missing', severity, when: { op: 'not', args: [{ op: 'is-present', args: [ref(id)] }] }, message: { template: 'x' } });
const conflicting = (a, b, severity = 'attention') => ({ id: 'r2', kind: 'conflicting', severity, when: { op: 'ne', args: [ref(a), ref(b)] }, message: { template: 'x' } });

test('1 missing and conflicting each give one plain sentence, with the note kind from the severity', () => {
  assert.equal(ruleSentence(missing('creatinine')), 'If creatinine is missing from the record, show an information note.');
  assert.equal(ruleSentence(missing('creatinine', 'attention')), 'If creatinine is missing from the record, show an attention note.');
  assert.equal(ruleSentence(conflicting('a', 'b')), 'If a and b disagree in the record, show an attention note.');
});

test('2 a label function is used when it returns text, the id otherwise', () => {
  const labelOf = (id) => (id === 'cr' ? 'Creatinine' : undefined);
  assert.equal(ruleSentence(missing('cr'), labelOf), 'If Creatinine is missing from the record, show an information note.');
  assert.equal(ruleSentence(missing('zz'), labelOf), 'If zz is missing from the record, show an information note.');
  assert.equal(ruleSentence(missing('cr'), 5), 'If cr is missing from the record, show an information note.');
});

test('3 any other shape, a non-object and an unknown severity give a general sentence', () => {
  assert.equal(ruleSentence({ when: { op: 'gt', args: [ref('a'), ref('b')] } }), UNKNOWN_SENTENCE);
  assert.equal(ruleSentence(null), UNKNOWN_SENTENCE);
  assert.equal(ruleSentence(undefined), UNKNOWN_SENTENCE);
  assert.match(ruleSentence(missing('a', 'weird')), /show a note\.$/);
});

test('4 hostile ids stay plain text: control characters become spaces, long ids are cut, the message text is never repeated', () => {
  const bad = '<img src=x onerror=alert(1)>\u0000\n' + 'a'.repeat(200);
  const s = ruleSentence({ ...missing(bad), message: { template: 'SECRET-MESSAGE' } });
  assert.ok(!/[\u0000-\u001f]/.test(s));
  assert.ok(s.length < 140);
  assert.ok(!s.includes('SECRET-MESSAGE'));
  assert.ok(s.includes('<img'), 'text is kept as text, not removed; the view shows it with textContent');
  assert.equal(ruleSentence(missing('')), 'If an input is missing from the record, show an information note.');
});

test('5 the sentence holds no figure or advice for any rule the form can add, and the module is pure', () => {
  let f = newRuleForm();
  f = { ...f, inputs: [{ id: 'a', concept: 'c', element: 'e', read: 'latest' }, { id: 'b', concept: 'd', element: 'e', read: 'latest' }] };
  for (const kind of FORM_RULE_KINDS) {
    const r = addRule(f, kind, kind === 'missing' ? ['a'] : ['a', 'b']);
    assert.ok(r.ok, kind);
    const s = ruleSentence(r.form.rules[0]);
    assert.ok(!/[0-9]/.test(s), s);
    assert.ok(!/\b(should|must|treat|dose|prescribe|order|recommend|normal|abnormal)\b/i.test(s), s);
  }
  const src = readFileSync(new URL('../src/rule-sentence.js', import.meta.url), 'utf8');
  assert.ok(!/\b(fetch|localStorage|sessionStorage|document|Date\.now|Math\.random|innerHTML)\b/.test(src.replace(/^\/\/.*$/gm, '')));
});
