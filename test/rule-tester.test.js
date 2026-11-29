// Row F25a: the rule tester model on synthetic sample contexts. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rulePack } from '../vendor/ccis/ccis-sdk-rules.js';
import { formFromRulePack } from '../src/rule-form.js';
import { runRuleTest, TESTER_REFUSALS } from '../src/rule-tester.js';

const ref = (id) => ({ ref: 'input', id });
const SPEC = {
  manifest: { id: 'demo.rules', name: 'Demo rules', type: 'rule-pack', version: '0.1.0', publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft' },
  class: 'data-quality', scope: { pathways: [{ type: 'pathway', id: 'demo.path', range: '0.1.0' }] },
  inputs: [{ id: 'a', concept: 'demo.a', read: 'latest' }, { id: 'b', concept: 'demo.b', read: 'latest' }, { id: 'seq', concept: 'demo.a', read: 'all' }],
  parameters: [{ id: 'gapDays', label: 'Gap', kind: 'interval', units: ['d'], enabledByDefault: false, suppliedBy: 'Local' }],
  rules: [
    { id: 'rConflict', kind: 'conflicting', severity: 'attention', when: { op: 'ne', args: [ref('a'), ref('b')] }, message: { template: 'Differ: {concept}' } },
    { id: 'rMissing', kind: 'missing', severity: 'info', when: { op: 'not', args: [{ op: 'is-present', args: [ref('a')] }] }, message: { template: 'No {concept}' } },
    { id: 'rSeq', kind: 'missing', severity: 'info', when: { op: 'not', args: [{ op: 'is-present', args: [ref('seq')] }] }, message: { template: 'x' } },
  ],
  tests: [{ id: 't1', rule: 'rMissing', fixture: 'f1', synthetic: true, enables: [], expect: 'fires' }],
  provenance: { origin: 'Synthetic origin', basis: 'Synthetic basis' }, sourceNote: 'Synthetic note.',
};
const form = () => formFromRulePack(rulePack(SPEC)).form;
const obs = (id, code, value) => ({ id, concept: { codes: [{ system: 'local', code }] }, kind: 'code', value: { code: value }, effective: '2026-01-01T00:00:00Z' });
const ctx = (observations) => ({ contextForm: 'ccis-context/1', observations });
const AS_OF = '2026-02-01T00:00:00Z';
const row = (r, id) => r.rows.find((x) => x.rule === id);

test('1 a missing rule fires when the concept is absent, with message and no record refs', () => {
  const r = runRuleTest({ form: form(), context: ctx([]), asOf: AS_OF });
  assert.equal(r.ok, true);
  const m = row(r, 'rMissing');
  assert.deepEqual([m.outcome, m.message, m.severity, m.recordRefs], ['fired', 'No demo.a', 'info', []]);
  assert.equal(r.prompts.length >= 1, true);
});

test('2 it does not fire when a record is present', () => {
  const r = runRuleTest({ form: form(), context: ctx([obs('o1', 'demo.a', 'x')]), asOf: AS_OF });
  assert.equal(row(r, 'rMissing').outcome, 'did-not-fire');
});

test('3 a conflicting rule fires for two inputs with different values and lists both record ids', () => {
  const r = runRuleTest({ form: form(), context: ctx([obs('o1', 'demo.a', 'x'), obs('o2', 'demo.b', 'y')]), asOf: AS_OF });
  const c = row(r, 'rConflict');
  assert.equal(c.outcome, 'fired');
  assert.deepEqual(c.recordRefs, ['o1', 'o2']);
  assert.equal(c.severity, 'attention');
});

test('4 a read-all input gives not-evaluated', () => {
  const r = runRuleTest({ form: form(), context: ctx([]), asOf: AS_OF });
  assert.equal(row(r, 'rSeq').outcome, 'not-evaluated');
});

test('5 a form that does not build as a pack returns the pack sentence', () => {
  const bad = { ...form(), inputs: [{ id: '', concept: '', element: '', read: 'latest' }] };
  assert.deepEqual(runRuleTest({ form: bad, context: ctx([]), asOf: AS_OF }), { ok: false, sentence: TESTER_REFUSALS.pack });
  assert.deepEqual(runRuleTest({ context: ctx([]), asOf: AS_OF }), { ok: false, sentence: TESTER_REFUSALS.pack });
});

test('6 a context that is not ccis-context/1 returns the context sentence', () => {
  assert.deepEqual(runRuleTest({ form: form(), context: { observations: [] }, asOf: AS_OF }), { ok: false, sentence: TESTER_REFUSALS.context });
  assert.deepEqual(runRuleTest({ form: form(), context: 'text', asOf: AS_OF }), { ok: false, sentence: TESTER_REFUSALS.context });
});

test('7 a bad asOf returns the time sentence', () => {
  for (const asOf of [undefined, '', 'yesterday', '2026-02-01']) {
    assert.deepEqual(runRuleTest({ form: form(), context: ctx([]), asOf }), { ok: false, sentence: TESTER_REFUSALS.time });
  }
});

test('8 the form and context are unchanged and a second run gives the same result', () => {
  const f = form(), c = ctx([obs('o1', 'demo.a', 'x'), obs('o2', 'demo.b', 'y')]);
  const fb = JSON.stringify(f), cb = JSON.stringify(c);
  const one = runRuleTest({ form: f, context: c, asOf: AS_OF });
  const two = runRuleTest({ form: f, context: c, asOf: AS_OF });
  assert.deepEqual(one, two);
  assert.equal(JSON.stringify(f), fb);
  assert.equal(JSON.stringify(c), cb);
});
