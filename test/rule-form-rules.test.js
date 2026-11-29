// Row F23a: rule pack form model, rules. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rulePack } from '../vendor/ccis/ccis-sdk-rules.js';
import { pathway } from '../vendor/ccis/ccis-sdk-pathway.js';
import { element } from '../vendor/ccis/ccis-sdk-element.js';
import { validatePanel } from '../src/validate-panel.js';
import { formFromRulePack, rulePackFromForm, setInput, setParameter } from '../src/rule-form.js';
import { addRule, setRule, setRuleInputs, removeRule, ruleShape } from '../src/rule-form-rules.js';

const bytes = (x) => JSON.stringify(x);
const ref = (id) => ({ ref: 'input', id });
const MISSING = { id: 'missingCreat', kind: 'missing', severity: 'info', when: { op: 'not', args: [{ op: 'is-present', args: [ref('creat')] }] }, message: { template: 'No value is recorded.' } };
const STALE = { id: 'oldRule', kind: 'stale', severity: 'info', when: { op: 'is-present', args: [ref('creat')] }, message: { template: 'Hand written.' } };
const T1 = { id: 't1', rule: 'missingCreat', fixture: 'f1', synthetic: true, enables: [], expect: 'fires' };
const spec = (over = {}) => ({
  manifest: { id: 'demo.rules', name: 'Demo rules', type: 'rule-pack', version: '0.1.0', publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft', references: [{ type: 'contextual-element', id: 'demo.a', range: '0.1.0' }] },
  class: 'data-quality', scope: { pathways: [{ type: 'pathway', id: 'demo.path', range: '0.1.0' }] },
  inputs: [{ id: 'creat', concept: 'creatinine', read: 'latest' }, { id: 'seq', concept: 'creatinine', element: 'demo.a', read: 'latest' }],
  parameters: [], rules: [MISSING], tests: [T1],
  provenance: { origin: 'Synthetic origin', basis: 'Synthetic basis' }, sourceNote: 'Synthetic note.', ...over,
});
const formOf = (over) => formFromRulePack(rulePack(spec(over))).form;
const known = [
  pathway({ manifest: { id: 'demo.path', name: 'D', type: 'pathway', version: '0.1.0', publisher: { name: 'S' }, standard: { version: '0.1.0' }, status: 'draft' }, scope: 'S.', intendedUse: 'U.', exclusions: [], elements: [{ type: 'contextual-element', id: 'demo.a', range: '0.1.0' }], stages: [{ id: 'entry', label: 'E', kind: 'report', entry: ['a.'], exit: ['b.'] }] }),
  element({ manifest: { id: 'demo.a', name: 'D', type: 'contextual-element', version: '0.1.0', publisher: { name: 'S' }, standard: { version: '0.1.0' }, status: 'draft' }, intent: { purpose: 'P.', setting: 'S.', population: 'Q.', exclusions: [], rationale: 'R.' },
    fields: [{ key: 'a', label: 'L', type: 'string', cardinality: { min: 0, max: 1 }, epistemic: ['absent'], sourceClasses: ['imported'], concept: { codeSystem: { id: 'local', version: '0.1.0' }, code: 'creatinine', mapping: { status: 'mapped' } } }], provenance: { origin: 'O', basis: 'B' } }),
];
const safety = (a) => validatePanel(a, { known }).layers.find((l) => l.name === 'executable-safety').outcome;
// A form without tests (cannot build: the SDK needs one), so a rule can be renamed or removed freely. Tests are F23b.
const bare = () => ({ ...JSON.parse(bytes(formOf())), tests: [] });

test('1 addRule missing builds the hand-written rule and passes the executable-safety layer', () => {
  let f = addRule(formOf(), 'missing', ['seq']).form;
  f = setRule(setRule(f, 1, 'id', 'missingSeq').form, 1, 'template', 'No sequence value.').form;
  const r = rulePackFromForm(f);
  assert.equal(r.ok, true, bytes(r));
  const by = rulePack(spec({ rules: [MISSING, { id: 'missingSeq', kind: 'missing', severity: 'info', when: { op: 'not', args: [{ op: 'is-present', args: [ref('seq')] }] }, message: { template: 'No sequence value.' } }] }));
  assert.equal(bytes(r.artefact), bytes(by));
  assert.equal(safety(r.artefact), 'passed');
});

test('2 addRule conflicting builds ne over two different inputs and passes the executable-safety layer', () => {
  let f = addRule(formOf(), 'conflicting', ['creat', 'seq']).form;
  f = setRule(setRule(f, 1, 'id', 'differs').form, 1, 'template', 'The two values differ.').form;
  const r = rulePackFromForm(f);
  assert.equal(r.ok, true, bytes(r));
  assert.deepEqual(r.artefact.rules[1].when, { op: 'ne', args: [ref('creat'), ref('seq')] });
  assert.equal(safety(r.artefact), 'passed');
  assert.equal(ruleShape(r.artefact.rules[1]), 'conflicting');
});

test('3 refusals: undeclared input, same input twice, wrong count, bad kind, 21st rule, not a draft', () => {
  const f = bare();
  assert.equal(addRule(f, 'missing', ['nope']).code, 'R-010');
  assert.equal(addRule(f, 'conflicting', ['creat', 'creat']).code, 'R-003');
  assert.equal(addRule(f, 'conflicting', ['creat']).code, 'R-003');
  assert.equal(addRule(f, 'stale', ['creat']).code, 'R-003');
  const full = { ...JSON.parse(bytes(f)), rules: Array.from({ length: 20 }, (_, i) => ({ ...MISSING, id: `r${i}` })) };
  assert.equal(addRule(full, 'missing', ['creat']).code, 'R-011');
  assert.equal(addRule({ ...JSON.parse(bytes(f)), editable: false }, 'missing', ['creat']).code, 'R-007');
});

test('4 setRule edits id, severity and template; any other name is refused without quoting the value', () => {
  const f = bare();
  assert.equal(setRule(f, 0, 'severity', 'attention').form.rules[0].severity, 'attention');
  assert.equal(setRule(f, 0, 'severity', 'critical').code, 'R-003');
  const bad = setRule(f, 0, 'when', '<b>hostile</b>');
  assert.equal(bad.code, 'R-003');
  assert.ok(!bad.sentence.includes('hostile'));
  assert.equal(setRule(f, 9, 'id', 'x').code, 'R-003');
  assert.equal(setRule(f, 0, 'template', 5).code, 'R-003');
});

test('5 setRuleInputs rebuilds the expression; a hand-written stale rule is refused R-008 but survives a round trip', () => {
  const f = setRuleInputs(bare(), 0, ['seq']).form;
  assert.deepEqual(f.rules[0].when.args[0].args[0], ref('seq'));
  assert.equal(setRuleInputs(bare(), 0, ['creat', 'seq']).code, 'R-003');
  const s = formOf({ rules: [MISSING, STALE] });
  assert.equal(ruleShape(STALE), null);
  assert.equal(setRule(s, 1, 'severity', 'attention').code, 'R-008');
  assert.equal(setRuleInputs(s, 1, ['creat']).code, 'R-008');
  assert.equal(bytes(rulePackFromForm(s).artefact), bytes(rulePack(spec({ rules: [MISSING, STALE] }))));
  assert.equal(removeRule(s, 1).ok, true);
});

test('6 removeRule and a rename are refused while a test names the rule, allowed when none does', () => {
  const f = formOf();
  assert.equal(removeRule(f, 0).code, 'R-009');
  assert.equal(setRule(f, 0, 'id', 'other').code, 'R-009');
  assert.equal(setRule(f, 0, 'id', 'missingCreat').ok, true);
  assert.equal(removeRule(bare(), 0).form.rules.length, 0);
  assert.equal(setRule(bare(), 0, 'id', 'other').form.rules[0].id, 'other');
});

test('7 renaming an input or a parameter is refused while it is read or enabled (guard in rule-form.js)', () => {
  const f = formOf();
  assert.equal(setInput(f, 0, 'id', 'renamed').code, 'R-005');
  assert.equal(setInput(f, 1, 'id', 'renamed').ok, true);
  assert.equal(setInput(f, 0, 'concept', 'other').ok, true);
  const p = formOf({ parameters: [{ id: 'gapDays', label: 'Gap', kind: 'interval', enabledByDefault: false, suppliedBy: 'Local' }], tests: [{ ...T1, enables: [{ parameter: 'gapDays', testOnly: true }] }] });
  assert.equal(setParameter(p, 0, 'id', 'other').code, 'R-006');
  assert.equal(setParameter(p, 0, 'label', 'Other').ok, true);
});

test('8 results are frozen, the input form is unchanged, and hostile strings stay data', () => {
  const f = bare();
  const before = bytes(f);
  const r = addRule(f, 'missing', ['creat']);
  setRule(f, 0, 'id', 'x'); removeRule(f, 0); setRuleInputs(f, 0, ['seq']);
  assert.equal(bytes(f), before);
  assert.ok(Object.isFrozen(r.form) && Object.isFrozen(r.form.rules[1]) && Object.isFrozen(r.form.rules[1].when));
  const hostile = '<img src=x onerror=alert(1)>';
  const h = setRule(r.form, 1, 'template', hostile);
  assert.equal(h.form.rules[1].message.template, hostile);
  const e = rulePackFromForm(setRule(r.form, 1, 'id', hostile).form);
  assert.ok(!bytes(e).includes('onerror'));
});
