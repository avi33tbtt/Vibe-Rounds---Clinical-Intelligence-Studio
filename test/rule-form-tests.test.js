// Row F23b: rule pack form model, synthetic tests. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rulePack } from '../vendor/ccis/ccis-sdk-rules.js';
import { pathway } from '../vendor/ccis/ccis-sdk-pathway.js';
import { element } from '../vendor/ccis/ccis-sdk-element.js';
import { validatePanel } from '../src/validate-panel.js';
import { formFromRulePack, rulePackFromForm } from '../src/rule-form.js';
import { addTest, setTest, setTestEnables, removeTest, testCoverage } from '../src/rule-form-tests.js';

const bytes = (x) => JSON.stringify(x);
const ref = (id) => ({ ref: 'input', id });
const MISSING = { id: 'missingCreat', kind: 'missing', severity: 'info', when: { op: 'not', args: [{ op: 'is-present', args: [ref('creat')] }] }, message: { template: 'No value is recorded.' } };
const GAP = { id: 'gapRule', kind: 'missing', severity: 'info', when: { op: 'gt', args: [{ op: 'time-diff', args: [ref('creat'), ref('seq')] }, { ref: 'parameter', id: 'gapDays' }] }, message: { template: 'Check the gap.' } };
const PARAM = { id: 'gapDays', label: 'Gap', kind: 'interval', units: ['d'], enabledByDefault: false, suppliedBy: 'Local' };
const T = (id, rule, expect, extra = {}) => ({ id, rule, fixture: `${id}-case`, synthetic: true, enables: [], expect, ...extra });
const spec = (over = {}) => ({
  manifest: { id: 'demo.rules', name: 'Demo rules', type: 'rule-pack', version: '0.1.0', publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft', references: [{ type: 'contextual-element', id: 'demo.a', range: '0.1.0' }] },
  class: 'data-quality', scope: { pathways: [{ type: 'pathway', id: 'demo.path', range: '0.1.0' }] },
  inputs: [{ id: 'creat', concept: 'creatinine', read: 'latest' }, { id: 'seq', concept: 'creatinine', element: 'demo.a', read: 'latest' }],
  parameters: [], rules: [MISSING], tests: [T('t1', 'missingCreat', 'fires')],
  provenance: { origin: 'Synthetic origin', basis: 'Synthetic basis' }, sourceNote: 'Synthetic note.', ...over,
});
const formOf = (over) => formFromRulePack(rulePack(spec(over))).form;
const known = [
  pathway({ manifest: { id: 'demo.path', name: 'D', type: 'pathway', version: '0.1.0', publisher: { name: 'S' }, standard: { version: '0.1.0' }, status: 'draft' }, scope: 'S.', intendedUse: 'U.', exclusions: [], elements: [{ type: 'contextual-element', id: 'demo.a', range: '0.1.0' }], stages: [{ id: 'entry', label: 'E', kind: 'report', entry: ['a.'], exit: ['b.'] }] }),
  element({ manifest: { id: 'demo.a', name: 'D', type: 'contextual-element', version: '0.1.0', publisher: { name: 'S' }, standard: { version: '0.1.0' }, status: 'draft' }, intent: { purpose: 'P.', setting: 'S.', population: 'Q.', exclusions: [], rationale: 'R.' },
    fields: [{ key: 'a', label: 'L', type: 'string', cardinality: { min: 0, max: 1 }, epistemic: ['absent'], sourceClasses: ['imported'], concept: { codeSystem: { id: 'local', version: '0.1.0' }, code: 'creatinine', mapping: { status: 'mapped' } } }], provenance: { origin: 'O', basis: 'B' } }),
];

test('1 addTest and setTest build the three tests of a rule; the pack passes every layer up to test-verification', () => {
  let f = formOf();
  for (const [i, expect] of [[1, 'does-not-fire'], [2, 'not-evaluated']]) {
    f = addTest(f, 'missingCreat').form;
    for (const [n, v] of [['id', `t${i + 1}`], ['fixture', `t${i + 1}-case`], ['expect', expect]]) f = setTest(f, i, n, v).form;
  }
  const r = rulePackFromForm(f);
  assert.equal(r.ok, true, bytes(r));
  assert.equal(bytes(r.artefact), bytes(rulePack(spec({ tests: [T('t1', 'missingCreat', 'fires'), T('t2', 'missingCreat', 'does-not-fire'), T('t3', 'missingCreat', 'not-evaluated')] }))));
  const v = validatePanel(r.artefact, { known });
  assert.equal(v.layers.find((l) => l.name === 'test-verification').outcome, 'passed', bytes(v.byRule));
  assert.ok(v.byRule.every((x) => x.severity !== 'error'), bytes(v.byRule));
});

test('2 testCoverage lists the missing cases and shrinks as tests are added', () => {
  const f = formOf();
  assert.deepEqual(testCoverage(f), [{ rule: 'missingCreat', missing: ['does-not-fire', 'not-evaluated'] }]);
  const g = setTest(addTest(f, 'missingCreat').form, 1, 'expect', 'does-not-fire').form;
  assert.deepEqual(testCoverage(g)[0].missing, ['not-evaluated']);
  assert.deepEqual(testCoverage({ ...JSON.parse(bytes(f)), tests: [] })[0].missing, ['fires', 'does-not-fire', 'not-evaluated']);
  assert.ok(Object.isFrozen(testCoverage(f)));
});

test('3 setTest refusals: other names, a bad expect, an unknown rule, a non-string, no value quoted', () => {
  const f = formOf();
  for (const n of ['synthetic', 'enables', 'when']) { const x = setTest(f, 0, n, '<b>hostile</b>'); assert.equal(x.code, 'R-003'); assert.ok(!x.sentence.includes('hostile')); }
  assert.equal(setTest(f, 0, 'expect', 'passes').code, 'R-003');
  assert.equal(setTest(f, 0, 'rule', 'nope').code, 'R-012');
  assert.equal(setTest(f, 0, 'id', 5).code, 'R-003');
  assert.equal(addTest(f, 'nope').code, 'R-012');
  assert.equal(setTest(f, 0, 'rule', 'missingCreat').ok, true);
});

test('4 setTestEnables writes testOnly true, refuses an undeclared parameter and repeats, and leaves parameters unchanged', () => {
  const f = formOf({ parameters: [PARAM], rules: [MISSING, GAP], tests: [T('t1', 'missingCreat', 'fires')] });
  const g = setTestEnables(f, 0, ['gapDays']);
  assert.deepEqual(g.form.tests[0].enables, [{ parameter: 'gapDays', testOnly: true }]);
  assert.equal(bytes(g.form.parameters), bytes(f.parameters));
  assert.equal(setTestEnables(f, 0, ['nope']).code, 'R-013');
  assert.equal(setTestEnables(f, 0, ['gapDays', 'gapDays']).code, 'R-003');
  assert.equal(setTestEnables(f, 0, 'gapDays').code, 'R-003');
  assert.equal(rulePackFromForm(g.form).artefact.parameters[0].enabledByDefault, false);
});

test('5 removeTest, and an opened pack with hand-written tests round trips to identical bytes', () => {
  const three = [T('t1', 'missingCreat', 'fires'), T('t2', 'missingCreat', 'does-not-fire'), T('t3', 'missingCreat', 'not-evaluated')];
  const f = formOf({ tests: three, 'x-demo': { kept: true } });
  assert.equal(bytes(rulePackFromForm(f).artefact), bytes(rulePack(spec({ tests: three, 'x-demo': { kept: true } }))));
  const r = removeTest(f, 1);
  assert.deepEqual(r.form.tests.map((t) => t.id), ['t1', 't3']);
  assert.equal(removeTest(f, 3).code, 'R-003');
});

test('6 a rule that reads a parameter also reports the not-evaluated case with a parameter left disabled', () => {
  const f = formOf({ parameters: [PARAM], rules: [GAP], tests: [T('t1', 'gapRule', 'fires')] });
  assert.deepEqual(testCoverage(f), [{ rule: 'gapRule', missing: ['does-not-fire', 'not-evaluated', 'not-evaluated-parameter-disabled'] }]);
  const on = { ...T('t2', 'gapRule', 'not-evaluated'), enables: [{ parameter: 'gapDays', testOnly: true }] };
  const g = formOf({ parameters: [PARAM], rules: [GAP], tests: [T('t1', 'gapRule', 'fires'), T('t3', 'gapRule', 'does-not-fire'), on] });
  assert.deepEqual(testCoverage(g)[0].missing, ['not-evaluated-parameter-disabled']);
});

test('7 not a draft is R-007 and an out-of-range index is R-003 on every function', () => {
  const f = { ...JSON.parse(bytes(formOf())), editable: false };
  for (const x of [addTest(f, 'missingCreat'), setTest(f, 0, 'id', 'x'), setTestEnables(f, 0, []), removeTest(f, 0)]) assert.equal(x.code, 'R-007');
  const g = formOf();
  for (const x of [setTest(g, 9, 'id', 'x'), setTestEnables(g, -1, []), removeTest(g, 1.5)]) assert.equal(x.code, 'R-003');
});

test('8 results are frozen, the input form is unchanged, and hostile strings stay data', () => {
  const f = formOf();
  const before = bytes(f);
  const r = addTest(f, 'missingCreat');
  setTest(f, 0, 'id', 'x'); setTestEnables(f, 0, []); removeTest(f, 0);
  assert.equal(bytes(f), before);
  assert.ok(Object.isFrozen(r.form) && Object.isFrozen(r.form.tests[1]) && Object.isFrozen(r.form.tests[1].enables));
  const hostile = '<img src=x onerror=alert(1)>';
  const h = setTest(r.form, 1, 'fixture', hostile);
  assert.equal(h.form.tests[1].fixture, hostile);
  const e = rulePackFromForm(h.form);
  assert.equal(e.ok, false);
  assert.ok(!bytes(e).includes('onerror'));
});
