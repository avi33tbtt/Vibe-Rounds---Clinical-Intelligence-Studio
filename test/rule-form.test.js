// Row F23: rule pack form model, basics. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rulePack } from '../vendor/ccis/ccis-sdk-rules.js';
import { pathway } from '../vendor/ccis/ccis-sdk-pathway.js';
import { element } from '../vendor/ccis/ccis-sdk-element.js';
import { validatePanel } from '../src/validate-panel.js';
import { newRuleForm, formFromRulePack, rulePackFromForm, setText, addPathway, removePathway, addInput, setInput, removeInput, addParameter, setParameter, removeParameter } from '../src/rule-form.js';

const TEXT = { id: 'demo.rules', name: 'Demo rules', version: '0.1.0', publisherName: 'Synthetic', sourceNote: 'Synthetic note.', origin: 'Synthetic origin', basis: 'Synthetic basis' };
const filled = () => { let f = newRuleForm(); for (const [n, v] of Object.entries(TEXT)) f = setText(f, n, v).form; return f; };
const path = (id, version = '0.1.0') => pathway({
  manifest: { id, name: 'Demo', type: 'pathway', version, publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft' },
  scope: 'S.', intendedUse: 'U.', exclusions: [], elements: [{ type: 'contextual-element', id: 'demo.a', range: '0.1.0' }],
  stages: [{ id: 'entry', label: 'Entry', kind: 'report', entry: ['Start.'], exit: ['End.'] }],
});
const SPEC = {
  manifest: { id: 'demo.rules', name: 'Demo rules', type: 'rule-pack', version: '0.1.0', publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft', references: [{ type: 'contextual-element', id: 'demo.a', range: '0.1.0' }] },
  class: 'data-quality', scope: { pathways: [{ type: 'pathway', id: 'demo.path', range: '0.1.0' }] },
  inputs: [{ id: 'creat', concept: 'creatinine', read: 'latest' }, { id: 'seq', concept: 'creatinine', element: 'demo.a', read: 'all' }],
  parameters: [{ id: 'gapDays', label: 'Gap', kind: 'interval', units: ['d'], enabledByDefault: false, suppliedBy: 'Local clinician' }],
  rules: [{ id: 'missingCreat', kind: 'missing', severity: 'info', when: { op: 'not', args: [{ op: 'is-present', args: [{ ref: 'input', id: 'creat' }] }] }, message: { template: 'No value is recorded.' } },
    { id: 'gapRule', kind: 'missing', severity: 'info', when: { op: 'gt', args: [{ op: 'time-diff', args: [{ ref: 'input', id: 'creat' }, { ref: 'input', id: 'seq' }] }, { ref: 'parameter', id: 'gapDays' }] }, message: { template: 'Check the gap.' } }],
  tests: [{ id: 't1', rule: 'missingCreat', fixture: 'f1', synthetic: true, enables: [], expect: 'fires' }],
  provenance: { origin: 'Synthetic origin', basis: 'Synthetic basis' }, sourceNote: 'Synthetic note.',
  governance: { author: 'Synthetic Author' }, 'x-demo': { note: 'kept' },
};
const FULL = () => rulePack(SPEC);
const el = element({
  manifest: { id: 'demo.a', name: 'Demo', type: 'contextual-element', version: '0.1.0', publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft' },
  intent: { purpose: 'P.', setting: 'S.', population: 'Q.', exclusions: [], rationale: 'R.' },
  fields: [{ key: 'a', label: 'Label a', type: 'string', cardinality: { min: 0, max: 1 }, epistemic: ['absent'], sourceClasses: ['imported'], concept: { codeSystem: { id: 'local', version: '0.1.0' }, code: 'creatinine', mapping: { status: 'mapped' } } }],
  provenance: { origin: 'O', basis: 'B' },
});
const bytes = (x) => JSON.stringify(x);

test('1 a new form and the text edits; unknown names and non-strings are refused', () => {
  const f = newRuleForm();
  assert.equal(f.editable, true);
  assert.deepEqual(Object.keys(f.text), ['id', 'name', 'version', 'publisherName', 'sourceNote', 'origin', 'basis']);
  const r = setText(f, 'name', 'Hello');
  assert.equal(r.form.text.name, 'Hello');
  assert.equal(f.text.name, '');
  for (const [n, v] of [['class', 'data-quality'], ['name', 5]]) { const x = setText(f, n, v); assert.equal(x.ok, false); assert.equal(x.code, 'R-003'); }
});

test('2 addPathway uses the bare version as the range, once per id', () => {
  const a = addPathway(filled(), path('demo.path', '1.2.3'));
  assert.deepEqual(a.form.scope, [{ id: 'demo.path', range: '1.2.3' }]);
  const dup = addPathway(a.form, path('demo.path', '1.2.4'));
  assert.equal(dup.code, 'R-004');
  assert.equal(addPathway(a.form, { manifest: { type: 'contextual-element', id: 'demo.x', version: '0.1.0' } }).code, 'R-004');
  assert.deepEqual(removePathway(a.form, 'demo.path').form.scope, []);
  assert.equal(removePathway(a.form, 'nope').code, 'R-003');
});

test('3 addInput and setInput; an unknown name is refused without quoting the value', () => {
  let f = addInput(filled()).form;
  f = setInput(f, 0, 'id', 'creat').form;
  const bad = setInput(f, 0, 'threshold', '<b>hostile</b>');
  assert.equal(bad.ok, false);
  assert.equal(bad.code, 'R-003');
  assert.ok(!bad.sentence.includes('hostile'));
  assert.equal(setInput(f, 5, 'id', 'x').code, 'R-003');
  assert.equal(setInput(f, 0, 'read', 3).code, 'R-003');
  assert.equal(f.inputs[0].id, 'creat');
});

test('4 addParameter always builds enabledByDefault false; setParameter refuses any value member', () => {
  let f = addParameter(filled()).form;
  f = setParameter(f, 0, 'id', 'gapDays').form;
  f = setParameter(f, 0, 'label', 'Gap').form;
  f = setParameter(f, 0, 'suppliedBy', 'Local clinician').form;
  assert.equal('enabledByDefault' in f.parameters[0], false);
  for (const n of ['value', 'default', 'enabledByDefault', 'threshold']) assert.equal(setParameter(f, 0, n, 'true').code, 'R-003');
  assert.equal(setParameter(f, 0, 'units', 'd').code, 'R-003');
  assert.deepEqual(setParameter(f, 0, 'units', ['d']).form.parameters[0].units, ['d']);
  const built = rulePackFromForm({ ...opened().form, parameters: f.parameters });
  assert.equal(built.artefact.parameters[0].enabledByDefault, false);
});

const opened = () => formFromRulePack(FULL());

test('5 removeInput and removeParameter are refused while a rule or test uses them, allowed when none does', () => {
  const f = opened().form;
  assert.equal(removeInput(f, 0).code, 'R-005');
  assert.equal(removeParameter(f, 0).code, 'R-006');
  const free = addInput(f).form;
  assert.equal(removeInput(free, 2).ok, true);
  const noRules = { ...JSON.parse(bytes(f)), rules: [], tests: [] };
  assert.equal(removeInput(noRules, 0).ok, true);
  assert.equal(removeParameter(noRules, 0).ok, true);
  const testUses = { ...JSON.parse(bytes(f)), rules: [], tests: [{ id: 't', rule: 'r', fixture: 'f', synthetic: true, enables: [{ parameter: 'gapDays', testOnly: true }], expect: 'fires' }] };
  assert.equal(removeParameter(testUses, 0).code, 'R-006');
});

test('6 a full pack round trips to identical bytes (rules, tests, x- member, governance) and passes the structure, reference and safety layers', () => {
  const r = rulePackFromForm(opened().form);
  assert.equal(r.ok, true, bytes(r));
  assert.equal(bytes(r.artefact), bytes(FULL()));
  assert.equal(r.artefact['x-demo'].note, 'kept');
  assert.equal(r.artefact.governance.author, 'Synthetic Author');
  const v = validatePanel(r.artefact, { known: [path('demo.path'), el] });
  assert.equal(v.layers.find((l) => l.name === 'reference-integrity').outcome, 'passed');
  assert.equal(v.layers.find((l) => l.name === 'executable-safety').outcome, 'passed', JSON.stringify(v.byRule));
});

test('7 an empty form builds with errors and no throw; a clinical-prompt pack is refused R-002', () => {
  const r = rulePackFromForm(newRuleForm());
  assert.equal(r.ok, false);
  assert.ok(r.errors.length >= 1 && r.errors[0].code.startsWith('S-') && typeof r.errors[0].where === 'string');
  const clinical = formFromRulePack({ ...JSON.parse(bytes(FULL())), class: 'clinical-prompt' });
  assert.equal(clinical.ok, false);
  assert.equal(clinical.code, 'R-002');
  assert.equal(formFromRulePack({ manifest: { type: 'pathway' } }).code, 'R-001');
  assert.equal(rulePackFromForm({ ...opened().form, editable: false }).errors[0].code, 'R-007');
});

test('8 values are frozen, inputs unchanged, and hostile strings stay data, never quoted in sentences', () => {
  const f = opened().form;
  assert.ok(Object.isFrozen(f) && Object.isFrozen(f.inputs[0]) && Object.isFrozen(f.kept));
  const before = bytes(f);
  setText(f, 'name', 'x'); addInput(f); removeInput(f, 0);
  assert.equal(bytes(f), before);
  const hostile = '<img src=x onerror=alert(1)>';
  const h = setText(filled(), 'name', hostile).form;
  assert.equal(h.text.name, hostile);
  const r = rulePackFromForm(setText(newRuleForm(), 'id', hostile).form);
  assert.equal(r.ok, false);
  assert.ok(!bytes(r).includes('onerror'));
});
