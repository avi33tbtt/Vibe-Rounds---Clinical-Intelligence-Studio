// Row F33b: extra analytics on the composed pathway. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { element } from '../vendor/ccis/ccis-sdk-element.js';
import { emptyWorkspace, putArtefact } from '../src/workspace.js';
import { newPathwayForm, setText, pickElement, pathwayFromForm } from '../src/pathway-form.js';
import { addContext, setContextElement } from '../src/pathway-contexts.js';
import { validatePanel } from '../src/validate-panel.js';
import { newComposition, setCompositionText, setCompositionExclusions, setPathwayExclusions, addExtraAnalytics, removeExtraAnalytics, composeAll } from '../src/composition.js';

const bind = (code) => ({ codeSystem: { id: 'local', version: '0.1.0' }, code, display: 'Glucose', mapping: { status: 'mapped' } });
const el = (id, key, owner, extra) => JSON.parse(JSON.stringify(element({
  manifest: { id, name: 'Demo', type: 'contextual-element', version: '0.1.0', publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft' },
  intent: { purpose: 'P.', setting: 'S.', population: 'Q.', exclusions: [], rationale: 'R.' },
  fields: [{ key, label: `Label ${key}`, type: 'string', cardinality: { min: 0, max: 1 }, epistemic: ['absent'], sourceClasses: ['imported'], concept: bind('glucose'), ...(owner ? { ownedBy: owner } : {}) }, ...(extra ? [{ key: extra, label: `Label ${extra}`, type: 'string', cardinality: { min: 0, max: 1 }, epistemic: ['absent'], sourceClasses: ['imported'] }] : [])],
  provenance: { origin: 'O', basis: 'B' },
})));
const pw = (id, els, ctx, tweak) => {
  let f = newPathwayForm();
  for (const [n, v] of Object.entries({ id, name: id, version: '0.1.0', publisherName: 'Synthetic', scope: 'Scope.', intendedUse: 'Use.' })) f = setText(f, n, v).form;
  for (const e of els) f = pickElement(f, e).form;
  if (ctx) { f = addContext(f, ctx.tag).form; f = setContextElement(f, f.contexts.length - 1, ctx.el, true).form; }
  const r = pathwayFromForm(f); assert.ok(r.ok, JSON.stringify(r));
  const a = JSON.parse(JSON.stringify(r.artefact)); if (tweak) tweak(a); return a;
};
const ws = (list) => list.reduce((w, a) => { const r = putArtefact(w, a); assert.ok(r.ok, JSON.stringify(r)); return r.workspace; }, emptyWorkspace());
const GT = { id: 'demo.group', name: 'Demo group', version: '0.1.0', publisherName: 'Synthetic', purpose: 'P.', setting: 'S.', population: 'Q.', rationale: 'R.', origin: 'O', basis: 'B', pathwayId: 'demo.composed', pathwayName: 'Composed', pathwayVersion: '0.1.0', scope: 'Scope.', intendedUse: 'Use.' };
const filled = (over = {}, pex = ['None.']) => { let c = newComposition(); for (const [n, v] of Object.entries({ ...GT, ...over })) c = setCompositionText(c, n, v).composition; c = setCompositionExclusions(c, ['None.']).composition; c = setPathwayExclusions(c, pex).composition; return { ...JSON.parse(JSON.stringify(c)), pathways: ['p.one@0.1.0', 'p.two@0.1.0'] }; };
const E1 = el('e.one', 'a'), E2 = el('e.two', 'b', { element: 'e.one', key: 'a' }, 'd'), E3 = el('e.three', 'c');
const good = () => ({ workspace: ws([E1, E2, pw('p.one', [E1], { tag: 'diabetes', el: 'e.one' }), pw('p.two', [E2], { tag: 'ckd', el: 'e.two' })]) });

const pkg = (id, version = '0.1.0') => ({ manifest: { id, name: 'Demo analytics', type: 'analytics-package', version, publisher: { name: 'Synthetic' } } });
const A1 = pkg('a.one'), A2 = pkg('a.two', '0.2.0');
const withAna = (id, range, requirement) => (a) => {
  a.analytics = [{ ref: { id, range, type: 'analytics-package' }, requirement }];
  a.manifest.references = [...(a.manifest.references ?? []), { id, type: 'analytics-package', version: '0.1.0' }];
};
const srcs = (t1, t2) => ({ workspace: ws([E1, E2, pw('p.one', [E1], { tag: 'diabetes', el: 'e.one' }, t1), pw('p.two', [E2], { tag: 'ckd', el: 'e.two' }, t2)]) });
const ids = (r) => (r.pathway.pathway.analytics ?? []).map((x) => x.ref.id);

test('1 a new composition has none; a good package is added with the bare version and optional', () => {
  assert.deepEqual(newComposition().extraAnalytics, []);
  const r = addExtraAnalytics(filled(), A1);
  assert.ok(r.ok);
  assert.deepEqual(r.composition.extraAnalytics, [{ ref: { id: 'a.one', range: '0.1.0' }, requirement: 'optional', version: '0.1.0' }]);
});

test('2 author range and required are kept; entries stay sorted by id', () => {
  let c = addExtraAnalytics(filled(), A2, 'required', '^0.2.0').composition;
  c = addExtraAnalytics(c, A1).composition;
  assert.deepEqual(c.extraAnalytics.map((x) => x.ref.id), ['a.one', 'a.two']);
  assert.deepEqual(c.extraAnalytics[1], { ref: { id: 'a.two', range: '^0.2.0' }, requirement: 'required', version: '0.2.0' });
});

test('3 bad input is refused with C-002 and the state is unchanged', () => {
  const c = addExtraAnalytics(filled(), A1).composition;
  const bad = [[E1], [{ manifest: { type: 'analytics-package', version: '0.1.0' } }], [A2, 'maybe'], [A2, 'optional', ''], [A1]];
  for (const args of bad) {
    const r = addExtraAnalytics(c, ...args);
    assert.equal(r.ok, false, JSON.stringify(args));
    assert.equal(r.code, 'C-002');
    assert.deepEqual(r.composition, c);
  }
});

test('4 removeExtraAnalytics removes one; an unknown id is refused', () => {
  const c = addExtraAnalytics(addExtraAnalytics(filled(), A1).composition, A2).composition;
  assert.deepEqual(removeExtraAnalytics(c, 'a.one').composition.extraAnalytics.map((x) => x.ref.id), ['a.two']);
  assert.equal(removeExtraAnalytics(c, 'a.nope').code, 'C-002');
});

test('5 composeAll lists the package in references and in analytics', () => {
  const r = composeAll(addExtraAnalytics(filled(), A1, 'required', '^0.1.0').composition, good());
  assert.ok(r.pathway.ok, JSON.stringify(r.pathway));
  assert.deepEqual(r.pathway.pathway.analytics, [{ ref: { id: 'a.one', range: '^0.1.0', type: 'analytics-package' }, requirement: 'required' }]);
  assert.ok(r.pathway.pathway.manifest.references.some((x) => x.id === 'a.one' && x.type === 'analytics-package' && x.version === '0.1.0'));
  assert.deepEqual(ids(composeAll(filled(), good())), []);
});

test('6 a package a source pathway lists with another range is an analytics-conflict', () => {
  const r = composeAll(addExtraAnalytics(filled(), A1, 'optional', '^0.1.0').composition, srcs(withAna('a.one', '0.1.0', 'optional')));
  assert.equal(r.pathway.ok, false);
  assert.ok(r.pathway.blockers.some((b) => b.status === 'analytics-conflict'), JSON.stringify(r.pathway));
});

test('7 required in one place and optional in the other stays required, with a note', () => {
  const r = composeAll(addExtraAnalytics(filled(), A1, 'required', '0.1.0').composition, srcs(withAna('a.one', '0.1.0', 'optional')));
  assert.ok(r.pathway.ok, JSON.stringify(r.pathway));
  assert.equal(r.pathway.pathway.analytics.find((x) => x.ref.id === 'a.one').requirement, 'required');
  assert.ok(r.pathway.notes.length > 0);
});

test('8 canonical and repeatable; composition frozen; the package is not changed', () => {
  const before = JSON.stringify(A1);
  const c = addExtraAnalytics(filled(), A1).composition;
  assert.ok(Object.isFrozen(c) && Object.isFrozen(c.extraAnalytics));
  assert.equal(composeAll(c, good()).pathway.bytes, composeAll(c, good()).pathway.bytes);
  assert.equal(JSON.stringify(A1), before);
});
