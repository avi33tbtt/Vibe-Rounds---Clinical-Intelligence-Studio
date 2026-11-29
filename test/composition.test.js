// Row F17: the composition model. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { element } from '../vendor/ccis/ccis-sdk-element.js';
import { emptyWorkspace, putArtefact } from '../src/workspace.js';
import { newPathwayForm, setText, pickElement, pathwayFromForm } from '../src/pathway-form.js';
import { newComposition, pathwaysFrom, setCompositionText, setCompositionExclusions, pickPathway, removePathway, chooseOwner, clearChoice, compose, COMPOSITION_REFUSALS } from '../src/composition.js';

const bind = (code) => ({ codeSystem: { id: 'local', version: '0.1.0' }, code, display: 'Glucose', mapping: { status: 'mapped' } });
const el = (id, key, owner, version = '0.1.0') => JSON.parse(JSON.stringify(element({
  manifest: { id, name: 'Demo', type: 'contextual-element', version, publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft' },
  intent: { purpose: 'P.', setting: 'S.', population: 'Q.', exclusions: [], rationale: 'R.' },
  fields: [{ key, label: `Label ${key}`, type: 'string', cardinality: { min: 0, max: 1 }, epistemic: ['absent'], sourceClasses: ['imported'], concept: bind('glucose'), ...(owner ? { ownedBy: owner } : {}) }],
  provenance: { origin: 'O', basis: 'B' },
})));
const pw = (id, els) => { let f = newPathwayForm(); for (const [n, v] of Object.entries({ id, name: id, version: '0.1.0', publisherName: 'Synthetic', scope: 'Scope.', intendedUse: 'Use.' })) f = setText(f, n, v).form; for (const e of els) f = pickElement(f, e).form; const r = pathwayFromForm(f); assert.ok(r.ok, JSON.stringify(r)); return JSON.parse(JSON.stringify(r.artefact)); };
const ws = (list) => list.reduce((w, a) => { const r = putArtefact(w, a); assert.ok(r.ok, JSON.stringify(r)); return r.workspace; }, emptyWorkspace());
const TEXT = { id: 'demo.group', name: 'Demo group', version: '0.1.0', publisherName: 'Synthetic', purpose: 'P.', setting: 'S.', population: 'Q.', rationale: 'R.', origin: 'O', basis: 'B' };
const filled = (keys) => { let c = newComposition(); for (const [n, v] of Object.entries(TEXT)) c = setCompositionText(c, n, v).composition; c = setCompositionExclusions(c, ['None.']).composition; for (const k of keys) c = { ...JSON.parse(JSON.stringify(c)), pathways: [...c.pathways, k] }; return c; };

const OWN = { element: 'e.one', key: 'a' };
const E1 = el('e.one', 'a'), E2 = el('e.two', 'b', OWN), E3 = el('e.three', 'c');
const okSources = () => ({ workspace: ws([E1, E2, pw('p.one', [E1]), pw('p.two', [E2])]) });
const twoOwners = () => ({ workspace: ws([E1, E3, pw('p.one', [E1]), pw('p.two', [E3])]) });
const K = ['p.one@0.1.0', 'p.two@0.1.0'];

test('1 a new composition is frozen; text setters accept known names only', () => {
  const c = newComposition();
  assert.ok(Object.isFrozen(c) && Object.isFrozen(c.text));
  assert.equal(setCompositionText(c, 'purpose', 'X.').composition.text.purpose, 'X.');
  assert.equal(setCompositionText(c, 'nope', 'X').code, 'C-002');
  assert.equal(setCompositionText(c, 'purpose', 5).code, 'C-002');
  assert.equal(setCompositionExclusions(c, 'a').code, 'C-002');
});

test('2 pickPathway refuses an unknown key and a repeat; removePathway', () => {
  const avail = pathwaysFrom(okSources());
  assert.deepEqual(avail.map((p) => p.key), K);
  let c = pickPathway(newComposition(), K[0], avail).composition;
  assert.equal(pickPathway(c, K[0], avail).code, 'C-003');
  assert.equal(pickPathway(c, 'nope@1.0.0', avail).code, 'C-003');
  assert.deepEqual(removePathway(c, K[0]).composition.pathways, []);
  assert.equal(removePathway(c, K[1]).code, 'C-003');
});

test('3 two pathways sharing a concept under one owner: status ok and a ready group', () => {
  const r = compose(filled(K), okSources());
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(r.ready, true);
  assert.deepEqual(r.notes, []);
  assert.equal(r.group.sharedConcepts.length, 1);
  assert.equal(r.group.sharedConcepts[0].concept, 'glucose');
});

test('4 two owners: blocked until chooseOwner, then one make-user-of revision; a bad choice is a blocker', () => {
  const none = compose(filled(K), twoOwners());
  assert.equal(none.ok, false);
  assert.ok(none.blockers.some((b) => b.status === 'second-owner'));
  assert.equal(none.group, undefined);
  const c = chooseOwner(filled(K), 'glucose', 'e.one', 'a').composition;
  const r = compose(c, twoOwners());
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(r.ready, false);
  assert.deepEqual(r.revisions.map((x) => [x.element, x.action]), [['e.three', 'make-user-of']]);
  const bad = compose(chooseOwner(filled(K), 'glucose', 'e.one', 'zzz').composition, twoOwners());
  assert.equal(bad.ok, false);
  assert.ok(bad.blockers.some((b) => b.status === 'bad-choice'));
  assert.deepEqual(Object.keys(clearChoice(c, 'glucose').composition.choices), []);
});

test('5 missing text gives a missing-text blocker and no group', () => {
  const r = compose({ ...JSON.parse(JSON.stringify(filled(K))), text: { ...TEXT, purpose: '', exclusions: [] } }, okSources());
  assert.equal(r.ok, false);
  assert.ok(r.blockers.some((b) => b.status === 'missing-text'));
  assert.equal(r.group, undefined);
});

test('6 a good build has members, required flags and the same canonical bytes twice', () => {
  const a = compose(filled(K), okSources()), b = compose(filled(K), okSources());
  assert.equal(a.bytes, b.bytes);
  assert.deepEqual(a.group.members.map((m) => [m.element.id, m.required]), [['e.one', false], ['e.two', false]]);
  assert.equal(JSON.parse(a.bytes).manifest.type, 'element-group');
});

test('7 the highest element version is used; a missing element blocks; one pathway is refused', () => {
  const E1b = el('e.one', 'a', null, '0.2.0');
  const r = compose(filled(K), { workspace: ws([E1, E1b, E2, pw('p.one', [E1]), pw('p.two', [E2])]) });
  assert.equal(r.group.members.find((m) => m.element.id === 'e.one').element.version, '0.2.0');
  const gone = compose(filled(K), { workspace: ws([E2, pw('p.one', [E1]), pw('p.two', [E2])]) });
  assert.equal(gone.ok, false);
  assert.ok(gone.blockers.some((b) => b.status === 'missing-element'));
  const one = compose(filled([K[0]]), okSources());
  assert.equal(one.code, COMPOSITION_REFUSALS[0].code);
});

test('8 results are frozen, inputs unchanged, a hostile id appears only as data', () => {
  const sources = okSources();
  const c = filled(K);
  const before = JSON.stringify([c, Object.keys(sources.workspace.entries)]);
  const r = compose(c, sources);
  assert.ok(Object.isFrozen(r) && Object.isFrozen(r.group));
  assert.equal(JSON.stringify([c, Object.keys(sources.workspace.entries)]), before);
  const evil = '<img src=x onerror=alert(1)>';
  const bad = setCompositionText(newComposition(), 'id', evil);
  assert.equal(bad.composition.text.id, evil);
  assert.ok(!JSON.stringify(setCompositionText(newComposition(), 'zzz', evil)).includes('img'));
});
