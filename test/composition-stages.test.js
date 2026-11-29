// Row F33a: stages of the composed pathway. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { element } from '../vendor/ccis/ccis-sdk-element.js';
import { emptyWorkspace, putArtefact } from '../src/workspace.js';
import { newPathwayForm, setText, pickElement, pathwayFromForm } from '../src/pathway-form.js';
import { addContext, setContextElement } from '../src/pathway-contexts.js';
import { validatePanel } from '../src/validate-panel.js';
import { newComposition, setCompositionText, setCompositionExclusions, setPathwayExclusions, chooseStages, removePathway, composeAll } from '../src/composition.js';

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

const S2 = [{ id: 'review', label: 'Review', kind: 'report', entry: ['Review started.'], exit: ['Review ended.'] }];
const S1 = [{ id: 'intake', label: 'Intake', kind: 'report', entry: ['Intake started.'], exit: ['Intake ended.'] }];
const two = () => ({ workspace: ws([E1, E2, pw('p.one', [E1], { tag: 'diabetes', el: 'e.one' }, (a) => { a.stages = JSON.parse(JSON.stringify(S1)); }), pw('p.two', [E2], { tag: 'ckd', el: 'e.two' }, (a) => { a.stages = JSON.parse(JSON.stringify(S2)); })]) });
const stagesOf = (r) => r.pathway.pathway.stages;

test('1 a new composition has stagesFrom null; a picked key and null are accepted', () => {
  assert.equal(newComposition().stagesFrom, null);
  const c = filled();
  assert.equal(chooseStages(c, 'p.two@0.1.0').composition.stagesFrom, 'p.two@0.1.0');
  assert.equal(chooseStages(chooseStages(c, 'p.two@0.1.0').composition, null).composition.stagesFrom, null);
});

test('2 a key that is not picked, or not a string, is refused with C-002 and nothing changes', () => {
  const c = filled();
  for (const bad of ['p.three@0.1.0', 7, undefined, {}]) {
    const r = chooseStages(c, bad);
    assert.equal(r.ok, false);
    assert.equal(r.code, 'C-002');
    assert.deepEqual(r.composition, c);
  }
});

test('3 unset: the composed pathway keeps the placeholder stage', () => {
  const r = composeAll(filled(), two());
  assert.ok(r.pathway.ok, JSON.stringify(r.pathway));
  assert.deepEqual(stagesOf(r).map((s) => s.id), ['entry']);
});

test('4 set: the stages equal the chosen source pathway stages', () => {
  const r = composeAll(chooseStages(filled(), 'p.one@0.1.0').composition, two());
  assert.ok(r.pathway.ok, JSON.stringify(r.pathway));
  assert.deepEqual(stagesOf(r), S1);
});

test('5 choosing the second pathway gives its stages, not the first', () => {
  const r = composeAll(chooseStages(filled(), 'p.two@0.1.0').composition, two());
  assert.deepEqual(stagesOf(r), S2);
});

test('6 removing the chosen pathway resets the choice; removing another keeps it', () => {
  const c = chooseStages(filled(), 'p.two@0.1.0').composition;
  assert.equal(removePathway(c, 'p.two@0.1.0').composition.stagesFrom, null);
  assert.equal(removePathway(c, 'p.one@0.1.0').composition.stagesFrom, 'p.two@0.1.0');
});

test('7 the result is canonical, repeatable and passes validatePanel', () => {
  const c = chooseStages(filled(), 'p.one@0.1.0').composition;
  const a = composeAll(c, two()), b = composeAll(c, two());
  assert.equal(a.pathway.bytes, b.pathway.bytes);
  const v = validatePanel(a.pathway.pathway, { known: [E1, E2, a.group.group] });
  assert.ok(v.ok, JSON.stringify(v));
});

test('8 the composition is frozen and the source pathway is not changed', () => {
  const src = two();
  const before = JSON.stringify(src.workspace);
  const c = chooseStages(filled(), 'p.one@0.1.0').composition;
  assert.ok(Object.isFrozen(c));
  composeAll(c, src);
  assert.equal(JSON.stringify(src.workspace), before);
});
