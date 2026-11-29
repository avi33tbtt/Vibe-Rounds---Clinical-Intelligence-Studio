// Row F26a: rule edit state. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rulePack } from '../vendor/ccis/ccis-sdk-rules.js';
import { element } from '../vendor/ccis/ccis-sdk-element.js';
import { newPathwayForm, setText, pickElement, pathwayFromForm } from '../src/pathway-form.js';
import { emptyMarket, publishArtefact, indexText } from '../vendor/ccis/ccis-market.js';
import { loadCatalogue } from '../src/catalogue.js';
import { formFromRulePack } from '../src/rule-form.js';
import { applyRuleEdit, availablePathways, openRuleFormFromCatalogue } from '../src/rule-state.js';

const ref = (id) => ({ ref: 'input', id });
const SPEC = {
  manifest: { id: 'demo.rules', name: 'Demo rules', type: 'rule-pack', version: '0.1.0', publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft' },
  class: 'data-quality', scope: { pathways: [{ type: 'pathway', id: 'demo.path', range: '0.1.0' }] },
  inputs: [{ id: 'a', concept: 'demo.a', read: 'latest' }, { id: 'b', concept: 'demo.b', read: 'latest' }],
  parameters: [{ id: 'gapDays', label: 'Gap', kind: 'interval', units: ['d'], enabledByDefault: false, suppliedBy: 'Local' }],
  rules: [{ id: 'rMissing', kind: 'missing', severity: 'info', when: { op: 'not', args: [{ op: 'is-present', args: [ref('a')] }] }, message: { template: 'No value.' } }],
  tests: [{ id: 't1', rule: 'rMissing', fixture: 'f1', synthetic: true, enables: [], expect: 'fires' }],
  provenance: { origin: 'Synthetic origin', basis: 'Synthetic basis' }, sourceNote: 'Synthetic note.',
};
const PACK = rulePack(SPEC);
const form = () => formFromRulePack(PACK).form;
const path = (id, version) => ({ manifest: { id, type: 'pathway', version } });
const P = [path('demo.path', '0.1.0'), path('demo.other', '0.2.0'), path('demo.other', '0.10.0'), path('demo.third', '0.1.0')];
const ap = (f, e) => applyRuleEdit(f, e, P);

test('1 free-text edits apply with redraw false', () => {
  const f = form();
  for (const e of [{ kind: 'text', name: 'name', value: 'N' }, { kind: 'input', index: 1, name: 'concept', value: 'demo.c' }, { kind: 'parameter', index: 0, name: 'units', value: ['d', 'w'] },
    { kind: 'rule', index: 0, name: 'template', value: 'T' }, { kind: 'test', index: 0, name: 'fixture', value: 'fx' }]) {
    const r = ap(f, e);
    assert.deepEqual([r.ok, r.redraw], [true, false], e.kind);
  }
});

test('2 selects, adds, removes and enables apply with redraw true', () => {
  const f = form();
  for (const e of [{ kind: 'input', index: 1, name: 'read', value: 'count' }, { kind: 'parameter', index: 0, name: 'kind', value: 'count' }, { kind: 'rule', index: 0, name: 'severity', value: 'attention' },
    { kind: 'test', index: 0, name: 'expect', value: 'does-not-fire' }, { kind: 'add-input' }, { kind: 'add-parameter' }, { kind: 'add-rule', ruleKind: 'conflicting', inputs: ['a', 'b'] },
    { kind: 'add-test', rule: 'rMissing' }, { kind: 'test-enables', index: 0, parameters: ['gapDays'] }, { kind: 'rule-inputs', index: 0, inputs: ['b'] },
    { kind: 'remove-pathway', id: 'demo.path' }, { kind: 'remove-test', index: 0 }, { kind: 'add-pathway', id: 'demo.third' }]) {
    const r = ap(f, e);
    assert.deepEqual([r.ok, r.redraw], [true, true], e.kind);
  }
});

test('3 add-pathway picks the highest version and refuses an unknown id and a repeat', () => {
  const r = ap(form(), { kind: 'add-pathway', id: 'demo.other' });
  assert.deepEqual(r.form.scope.map((s) => [s.id, s.range]), [['demo.path', '0.1.0'], ['demo.other', '0.10.0']]);
  for (const id of ['nope', 'demo.path']) {
    const x = ap(form(), { kind: 'add-pathway', id });
    assert.deepEqual([x.ok, x.code, x.where], [false, 'R-004', 'scope']);
  }
});

test('4 each input, parameter, rule and test event reaches its model call', () => {
  let f = form();
  f = ap(f, { kind: 'add-input' }).form; assert.equal(f.inputs.length, 3);
  f = ap(f, { kind: 'input', index: 2, name: 'id', value: 'c' }).form; assert.equal(f.inputs[2].id, 'c');
  f = ap(f, { kind: 'remove-input', index: 2 }).form; assert.equal(f.inputs.length, 2);
  f = ap(f, { kind: 'add-parameter' }).form; f = ap(f, { kind: 'parameter', index: 1, name: 'label', value: 'L' }).form; assert.equal(f.parameters[1].label, 'L');
  f = ap(f, { kind: 'remove-parameter', index: 1 }).form; assert.equal(f.parameters.length, 1);
  f = ap(f, { kind: 'add-rule', ruleKind: 'conflicting', inputs: ['a', 'b'] }).form; assert.equal(f.rules.length, 2);
  f = ap(f, { kind: 'rule', index: 1, name: 'id', value: 'rConf' }).form; assert.equal(f.rules[1].id, 'rConf');
  f = ap(f, { kind: 'rule-inputs', index: 1, inputs: ['b', 'a'] }).form; assert.equal(f.rules[1].when.args[0].id, 'b');
  f = ap(f, { kind: 'remove-rule', index: 1 }).form; assert.equal(f.rules.length, 1);
  f = ap(f, { kind: 'add-test', rule: 'rMissing' }).form; f = ap(f, { kind: 'test', index: 1, name: 'id', value: 't2' }).form;
  f = ap(f, { kind: 'test-enables', index: 1, parameters: ['gapDays'] }).form;
  assert.deepEqual([f.tests[1].id, f.tests[1].enables], ['t2', [{ parameter: 'gapDays', testOnly: true }]]);
  f = ap(f, { kind: 'remove-test', index: 1 }).form; assert.equal(f.tests.length, 1);
});

test('5 a refusal keeps code and sentence, returns the unchanged form and the right where', () => {
  const f = form();
  const a = ap(f, { kind: 'rule', index: 0, name: 'severity', value: 'urgent' });
  assert.deepEqual([a.ok, a.code, a.where, a.redraw], [false, 'R-003', 'rules.0', false]);
  assert.equal(typeof a.sentence, 'string');
  assert.equal(a.form, f);
  assert.equal(ap(f, { kind: 'test', index: 0, name: 'rule', value: 'zzz' }).where, 'tests.0');
  assert.equal(ap(f, { kind: 'add-rule', ruleKind: 'missing', inputs: ['zzz'] }).where, 'form');
  assert.equal(ap(f, { kind: 'input', index: 0, name: 'id', value: 'renamed' }).code, 'R-005');
});

test('6 an unknown kind is refused with R-003 and a non-draft form refuses every kind', () => {
  assert.deepEqual([ap(form(), { kind: 'zap' }).ok, ap(form(), { kind: 'zap' }).code, ap(form(), undefined).code], [false, 'R-003', 'R-003']);
  const locked = { ...form(), editable: false };
  for (const e of [{ kind: 'text', name: 'name', value: 'N' }, { kind: 'add-input' }, { kind: 'add-rule', ruleKind: 'missing', inputs: ['a'] }, { kind: 'add-test', rule: 'rMissing' }, { kind: 'remove-pathway', id: 'demo.path' }]) {
    const r = ap(locked, e);
    assert.deepEqual([r.ok, r.code], [false, 'R-007'], e.kind);
  }
});

test('7 availablePathways leaves out scoped ids, sorts by id and compares versions as numbers', () => {
  assert.deepEqual(availablePathways(form(), P), [{ id: 'demo.other', version: '0.10.0' }, { id: 'demo.third', version: '0.1.0' }]);
  assert.deepEqual(availablePathways(form(), []), []);
});

test('8 openRuleFormFromCatalogue opens a rule pack only and no edit changes its input form', () => {
  const A1 = JSON.parse(JSON.stringify(element({
    manifest: { id: 'demo.a', name: 'Demo', type: 'contextual-element', version: '0.1.0', publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft' },
    intent: { purpose: 'P.', setting: 'S.', population: 'Q.', exclusions: [], rationale: 'R.' },
    fields: [{ key: 'a', label: 'Label a', type: 'string', cardinality: { min: 0, max: 1 }, epistemic: ['absent'], sourceClasses: ['imported'] }],
    provenance: { origin: 'O', basis: 'B' },
  })));
  let pf = newPathwayForm();
  for (const [n, v] of Object.entries({ id: 'demo.path', name: 'P', version: '0.1.0', publisherName: 'S', scope: 'S.', intendedUse: 'U.' })) pf = setText(pf, n, v).form;
  const built = pathwayFromForm(pickElement(pf, A1).form);
  assert.equal(built.ok, true, JSON.stringify(built));
  let m = emptyMarket();
  for (const a of [A1, built.artefact, JSON.parse(JSON.stringify(rulePack({ ...SPEC, tests: ['fires', 'does-not-fire', 'not-evaluated'].map((expect, i) => ({ id: `c${i}`, rule: 'rMissing', fixture: `f${i}`, synthetic: true, enables: [], expect })) })))]) { const r = publishArtefact({ market: m, artefact: a }); assert.ok(r.ok, JSON.stringify(r)); m = r.market; }
  const files = [{ path: 'market/index.json', text: indexText(m) }, ...Object.entries(m.files).map(([p, text]) => ({ path: `market/${p}`, text }))];
  const cat = loadCatalogue(files).catalogue;
  const open = openRuleFormFromCatalogue(cat, 'demo.rules@0.1.0');
  assert.deepEqual([open.ok, open.form.text.id, open.form.rules.length], [true, 'demo.rules', 1]);
  assert.equal(openRuleFormFromCatalogue(cat, 'nope').ok, false);
  assert.equal(openRuleFormFromCatalogue(null, 'x').ok, false);
  const f = form(), before = JSON.stringify(f);
  ap(f, { kind: 'rule', index: 0, name: 'severity', value: 'attention' }); ap(f, { kind: 'remove-test', index: 0 }); ap(f, { kind: 'zap' });
  assert.equal(JSON.stringify(f), before);
});
