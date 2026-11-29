// Row F33d: standard version of the composed group and pathway. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { element } from '../vendor/ccis/ccis-sdk-element.js';
import { emptyWorkspace, putArtefact } from '../src/workspace.js';
import { newPathwayForm, setText, pickElement, pathwayFromForm } from '../src/pathway-form.js';
import { addContext, setContextElement } from '../src/pathway-contexts.js';
import { validatePanel } from '../src/validate-panel.js';
import { newComposition, setCompositionText, setCompositionExclusions, setPathwayExclusions, chooseStandard, compose, composeAll } from '../src/composition.js';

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

const std = (r) => [r.group.group.manifest.standard.version, r.pathway.pathway.manifest.standard.version];

test('1 a new composition has standardVersion null; 0.2.0, 0.1.0 and null are accepted', () => {
  assert.equal(newComposition().standardVersion, null);
  for (const v of ['0.2.0', '0.1.0', null]) assert.equal(chooseStandard(filled(), v).composition.standardVersion, v);
});

test('2 any other value is refused with C-002 and the state is unchanged', () => {
  const c = chooseStandard(filled(), '0.2.0').composition;
  for (const bad of ['0.3.0', '', 2, undefined, {}]) {
    const r = chooseStandard(c, bad);
    assert.equal(r.ok, false);
    assert.equal(r.code, 'C-002');
    assert.deepEqual(r.composition, c);
  }
});

test('3 unset: both manifests read 0.1.0', () => {
  const r = composeAll(filled(), good());
  assert.ok(r.pathway.ok, JSON.stringify(r.pathway));
  assert.deepEqual(std(r), ['0.1.0', '0.1.0']);
});

test('4 0.2.0: both manifests read 0.2.0 and nothing else in the bytes changes', () => {
  const a = composeAll(filled(), good());
  const b = composeAll(chooseStandard(filled(), '0.2.0').composition, good());
  assert.deepEqual(std(b), ['0.2.0', '0.2.0']);
  assert.equal(b.group.bytes.replace('"version":"0.2.0"', '"version":"0.1.0"'), a.group.bytes);
  assert.equal(b.pathway.bytes.replace('"version":"0.2.0"', '"version":"0.1.0"'), a.pathway.bytes);
});

test('5 the group and pathway at 0.2.0 pass validatePanel', () => {
  const r = composeAll(chooseStandard(filled(), '0.2.0').composition, good());
  const known = [E1, E2, r.group.group];
  const vg = validatePanel(r.group.group, { known: [E1, E2] });
  const vp = validatePanel(r.pathway.pathway, { known });
  assert.ok(vg.ok, JSON.stringify(vg));
  assert.ok(vp.ok, JSON.stringify(vp));
});

test('6 compose alone (the group) also uses the choice', () => {
  const g = compose(chooseStandard(filled(), '0.2.0').composition, good());
  assert.equal(g.group.manifest.standard.version, '0.2.0');
  assert.equal(compose(filled(), good()).group.manifest.standard.version, '0.1.0');
});

test('7 canonical and repeatable', () => {
  const c = chooseStandard(filled(), '0.2.0').composition;
  const a = composeAll(c, good()), b = composeAll(c, good());
  assert.equal(a.group.bytes, b.group.bytes);
  assert.equal(a.pathway.bytes, b.pathway.bytes);
});

test('8 the composition is frozen and the sources are not changed', () => {
  const src = good();
  const before = JSON.stringify(src.workspace);
  const c = chooseStandard(filled(), '0.2.0').composition;
  assert.ok(Object.isFrozen(c));
  composeAll(c, src);
  assert.equal(JSON.stringify(src.workspace), before);
});
