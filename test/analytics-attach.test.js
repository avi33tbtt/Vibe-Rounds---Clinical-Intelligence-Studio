// Row F20: analytics attach model. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { element } from '../vendor/ccis/ccis-sdk-element.js';
import { analytics } from '../vendor/ccis/ccis-sdk-analytics.js';
import { pathway } from '../vendor/ccis/ccis-sdk-pathway.js';
import { newPathwayForm, formFromPathway, pathwayFromForm, setText, pickElement, PATHWAY_FORM_REFUSALS } from '../src/pathway-form.js';
import { attachAnalytics, setRequirement, detachAnalytics, attachReport } from '../src/analytics-attach.js';

const J = (x) => JSON.parse(JSON.stringify(x));
const man = (id, type) => ({ id, name: 'Demo', type, version: '0.1.0', publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft' });
const EL = J(element({
  manifest: man('demo.a', 'contextual-element'),
  intent: { purpose: 'P.', setting: 'S.', population: 'Q.', exclusions: [], rationale: 'R.' },
  fields: [{ key: 'a', label: 'Label a', type: 'string', cardinality: { min: 0, max: 1 }, epistemic: ['absent'], sourceClasses: ['imported'] }],
  provenance: { origin: 'O', basis: 'B' },
}));
const PKG = J(analytics({
  manifest: man('demo.an', 'analytics-package'), question: 'Is a present?', intendedUsers: ['Demo.'], population: 'Demo.',
  limitations: { statement: 'Demo.', items: [] },
  context: [{ ref: { id: 'demo.a', type: 'contextual-element', range: '0.1.0' }, fields: ['a'] }],
  inputs: [{ key: 'a', element: 'demo.a', field: 'a', type: 'string', onMissing: 'indeterminate' }],
  parameters: [], operatorSet: { name: 'ccis-core', version: '0.1.0' },
  computation: [{ output: 'o', expr: { op: 'is-present', args: [{ ref: 'input', id: 'a' }] } }],
  outputs: [{ id: 'o', kind: 'classification', labels: ['Present', 'Absent'], states: ['indeterminate'], carries: ['warnings', 'limitations', 'missingDataNotes'] }],
  interpretation: { meaning: 'Demo.', prohibited: ['Demo.'] }, executionProfile: { maxSteps: 100, maxDepth: 10, maxOutputBytes: 1000 },
  evidence: { statement: 'Demo.', sources: [] }, provenance: { origin: 'O', basis: 'B' },
}));
const RUNTIME = { engine: { version: '0.1.0' }, operatorSet: { name: 'ccis-core', majors: [0] }, limits: { maxSteps: 1000, maxDepth: 20, maxOutputBytes: 10000 }, standardMajors: [0] };
const TEXT = { id: 'demo.path', name: 'Demo path', version: '0.1.0', publisherName: 'Synthetic', scope: 'Scope.', intendedUse: 'Use.' };
const base = () => { let f = newPathwayForm(); for (const [n, v] of Object.entries(TEXT)) f = setText(f, n, v).form; return pickElement(f, EL).form; };
const withPkg = (req) => attachAnalytics(base(), PKG, req).form;

test('1 attach refuses a non-package and a repeat, default optional', () => {
  const r = attachAnalytics(base(), PKG);
  assert.equal(r.ok, true);
  assert.equal(r.form.analytics[0].requirement, 'optional');
  assert.deepEqual(r.form.analytics[0].ref, { type: 'analytics-package', id: 'demo.an', range: '0.1.0' });
  assert.equal(attachAnalytics(base(), EL).code, 'P-011');
  assert.equal(attachAnalytics(r.form, PKG).code, 'P-010');
  assert.equal(attachAnalytics(base(), PKG, 'maybe').code, 'P-003');
});

test('2 setRequirement and detachAnalytics', () => {
  const f = withPkg();
  const up = setRequirement(f, 'demo.an', 'required');
  assert.equal(up.form.analytics[0].requirement, 'required');
  assert.equal(setRequirement(f, 'demo.zz', 'required').code, 'P-003');
  assert.equal(setRequirement(f, 'demo.an', 'maybe').code, 'P-003');
  assert.deepEqual(detachAnalytics(up.form, 'demo.an').form.analytics, []);
  assert.equal(detachAnalytics(f, 'demo.zz').code, 'P-003');
});

test('3 round trip keeps analytics and unknown members, not in kept.root', () => {
  const art = J(pathway({
    manifest: man('demo.path', 'pathway'), scope: 'S.', intendedUse: 'U.', exclusions: [],
    elements: [{ type: 'contextual-element', id: 'demo.a', range: '0.1.0' }],
    stages: [{ id: 'entry', label: 'Entry', kind: 'report', entry: ['x.'], exit: ['y.'] }],
    analytics: [{ ref: { type: 'analytics-package', id: 'demo.an', version: '0.1.0' }, requirement: 'required' }],
  }));
  art.analytics[0]['x-note'] = 'kept';
  const f = formFromPathway(art).form;
  assert.equal(f.analytics.length, 1);
  assert.equal('analytics' in f.kept.root, false);
  const back = pathwayFromForm(f);
  assert.equal(back.ok, true);
  assert.equal(JSON.stringify(back.artefact.analytics), JSON.stringify(art.analytics));
  assert.equal('analytics' in pathwayFromForm(base()).artefact, false);
});

test('4 a held matching package is compatible and does not block', () => {
  const r = attachReport(withPkg('required'), [EL, PKG], RUNTIME);
  assert.equal(r.ok, true);
  assert.equal(r.packages[0].outcome, 'compatible');
  assert.equal(r.packages[0].blocks, false);
  assert.equal(r.blocked, false);
});

test('5 a required package that is not held blocks, an optional one does not', () => {
  const req = attachReport(withPkg('required'), [EL], RUNTIME);
  assert.equal(req.packages[0].outcome, 'incompatible');
  assert.equal(req.packages[0].blocks, true);
  assert.equal(req.blocked, true);
  const opt = attachReport(withPkg('optional'), [EL], RUNTIME);
  assert.equal(opt.packages[0].outcome, 'incompatible');
  assert.equal(opt.packages[0].blocks, false);
  assert.equal(opt.blocked, false);
});

test('6 an invalid form returns ok false without throwing', () => {
  const r = attachReport(newPathwayForm(), [EL, PKG], RUNTIME);
  assert.equal(r.ok, false);
  assert.ok(r.errors.length > 0);
  assert.equal(attachReport(base(), undefined, RUNTIME).ok, true);
});

test('7 data readiness is not-assessed and never needs-data', () => {
  const r = attachReport(withPkg('required'), [EL, PKG], RUNTIME);
  assert.equal(r.dataReadiness, 'not-assessed');
  assert.equal(r.resultForm, 'ccis-compatibility-static/1');
  assert.equal(JSON.stringify(r).includes('needs-data'), false);
});

test('8 results are frozen, input unchanged, refusals quote no value', () => {
  const f = withPkg();
  const before = JSON.stringify(f);
  const held = [EL, PKG], heldBefore = JSON.stringify(held);
  const r = attachReport(f, held, RUNTIME);
  assert.ok(Object.isFrozen(r) && Object.isFrozen(r.packages[0]));
  assert.equal(JSON.stringify(f), before);
  assert.equal(JSON.stringify(held), heldBefore);
  const bad = attachAnalytics(base(), { manifest: { type: 'SECRET-VALUE' } });
  assert.equal(bad.sentence, PATHWAY_FORM_REFUSALS.find((x) => x.code === 'P-011').sentence);
  assert.equal(JSON.stringify(bad).includes('SECRET-VALUE'), false);
});
