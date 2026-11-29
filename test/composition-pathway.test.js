// Row F17a: the composed pathway in the composition model. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { element } from '../vendor/ccis/ccis-sdk-element.js';
import { emptyWorkspace, putArtefact } from '../src/workspace.js';
import { newPathwayForm, setText, pickElement, pathwayFromForm } from '../src/pathway-form.js';
import { addContext, setContextElement } from '../src/pathway-contexts.js';
import { validatePanel } from '../src/validate-panel.js';
import { newComposition, setCompositionText, setCompositionExclusions, setPathwayExclusions, chooseOwner, compose, composeAll, COMPOSITION_TEXT_NAMES } from '../src/composition.js';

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

test('1 new text names and setPathwayExclusions accept known input only', () => {
  const c = newComposition();
  for (const n of ['pathwayId', 'pathwayName', 'pathwayVersion', 'scope', 'intendedUse']) assert.ok(COMPOSITION_TEXT_NAMES.includes(n));
  assert.deepEqual(setPathwayExclusions(c, ['x']).composition.text.pathwayExclusions, ['x']);
  assert.equal(setPathwayExclusions(c, 'x').code, 'C-002');
  assert.equal(setCompositionText(c, 'nope', 'x').code, 'C-002');
});

test('2 a ready group and good text give a pathway of the group members, canonical and repeatable', () => {
  const r = composeAll(filled(), good());
  assert.ok(r.group.ok && r.group.ready, JSON.stringify(r.group));
  assert.ok(r.pathway.ok, JSON.stringify(r.pathway));
  assert.deepEqual(r.pathway.pathway.elements.map((e) => e.id), r.group.group.members.map((m) => m.element.id));
  assert.equal(composeAll(filled(), good()).pathway.bytes, r.pathway.bytes);
  assert.deepEqual(r.pathway.pathway.exclusions, ['None.']);
});

test('3 missing scope is a missing-text blocker; the group result is still returned', () => {
  const r = composeAll(filled({ scope: '' }), good());
  assert.ok(r.group.ok);
  assert.equal(r.pathway.ok, false);
  assert.ok(r.pathway.blockers.some((b) => b.status === 'missing-text'));
  const r2 = composeAll(filled({}, []), good());
  assert.equal(r2.pathway.ok, true);
});

test('4 a group that is not ready gives pathway null and C-004', () => {
  const src = { workspace: ws([E1, E3, pw('p.one', [E1]), pw('p.two', [E3])]) };
  const r = composeAll(chooseOwner(filled(), 'glucose', 'e.one', 'a').composition, src);
  assert.equal(r.group.ready, false);
  assert.equal(r.pathway, null);
  assert.equal(r.pathwayNote.code, 'C-004');
  assert.equal(composeAll(filled(), src).pathway, null);
});

test('5 the user element shows without the shared field; the owner keeps it', () => {
  const r = composeAll(filled(), good());
  const items = r.pathway.pathway.entryForm?.sections.flatMap((s) => s.items) ?? [];
  const one = items.find((i) => i.element === 'e.one');
  assert.ok(one && (one.fields === undefined || one.fields.includes('a')));
  assert.ok(!items.some((i) => i.element === 'e.two' && (i.fields ?? ['b', 'd']).includes('b')));
});

test('6 one section id with two labels gives a section-conflict', () => {
  const rename = (a) => { a.entryForm.sections[0].label = 'Other label'; };
  const src = { workspace: ws([E1, E2, pw('p.one', [E1]), pw('p.two', [E2], null, rename)]) };
  const r = composeAll(filled(), src);
  assert.ok(r.group.ok);
  assert.ok(r.pathway.blockers.some((b) => b.status === 'section-conflict'), JSON.stringify(r.pathway));
});

test('7 contexts of both sources are unioned and the pathway passes validatePanel', () => {
  const r = composeAll(filled(), good());
  assert.deepEqual(r.pathway.pathway.contexts.map((c) => c.id).sort(), ['ckd', 'diabetes']);
  const known = [E1, E2, r.group.group];
  const v = validatePanel(r.pathway.pathway, { known });
  assert.ok(v.ok, JSON.stringify(v));
});

test('8 results are frozen, inputs unchanged, a hostile id stays data', () => {
  const c = filled({ pathwayId: '<img src=x onerror=1>' });
  const before = JSON.stringify(c);
  const r = composeAll(c, good());
  assert.ok(Object.isFrozen(r) && Object.isFrozen(r.group));
  assert.equal(JSON.stringify(c), before);
  assert.equal(compose(c, good()).ok, true);
  assert.ok(JSON.stringify(r.pathway).includes('<img src=x onerror=1>') || r.pathway.ok === false);
});
