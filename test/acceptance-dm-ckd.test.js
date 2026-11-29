// Row F33c: acceptance. The Studio composition flow rebuilds the CCIS-authored `dm-ckd` byte for byte (ED-187, ED-188).
// Prototype. Synthetic data only. Not for clinical use. Fixtures are byte copies from CCIS (see MANIFEST.json); plain Node, nothing written.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { checksumOf } from '../vendor/ccis/ccis-compile.js';
import { emptyWorkspace, putArtefact } from '../src/workspace.js';
import { newComposition, setCompositionText, setCompositionExclusions, setPathwayExclusions, pickPathway, chooseStages, chooseStandard, addExtraAnalytics, composeAll } from '../src/composition.js';

const DIR = new URL('./fixtures/ecosystem/', import.meta.url);
const raw = (n) => readFileSync(new URL(n, DIR), 'utf8');
const rd = (n) => JSON.parse(raw(n));
const MANIFEST = rd('MANIFEST.json');
const ELEMENTS = ['core.presentation', 'core.examination', 'core.assessment-plan', 'core.vitals', 'core.fluid-balance', 'core.event-times', 'dm.core', 'dm.glycaemic-monitoring', 'ckd.core', 'ckd.kidney-function'];
const PAIRED = rd('dm-ckd.paired-renal-glycaemic-documentation.analytics.json');
const DM = rd('dm.pathway.json');
// The author text of CCIS scripts/build-ecosystem-dm-ckd.js (commit in MANIFEST), copied unchanged.
const TEXT = {
  id: 'dm-ckd.group', name: 'Diabetes and kidney disease elements', version: '0.1.0', publisherName: 'Synthetic test publisher',
  purpose: 'Demo composition of two pathways.', setting: 'Any demo setting.', population: 'Synthetic people only.', rationale: 'Demonstration only.',
  origin: 'Synthetic demonstration.', basis: 'None. No clinical source.',
  pathwayId: 'dm-ckd', pathwayName: 'Diabetes and kidney disease documentation', pathwayVersion: '0.1.0',
  scope: 'Documentation of the information recorded for a person with diabetes and chronic kidney disease in the synthetic demo. Describes information needed only.',
  intendedUse: DM.intendedUse,
};
const workspace = (skip = null, order = ELEMENTS) => {
  let w = emptyWorkspace();
  for (const a of [...order.filter((i) => i !== skip).map((i) => rd(`${i}.element.json`)), rd('dm.pathway.json'), rd('ckd.pathway.json')]) {
    const r = putArtefact(w, a); assert.ok(r.ok, JSON.stringify(r)); w = r.workspace;
  }
  return w;
};
const composition = (over = {}, keys = ['dm@0.1.0', 'ckd@0.1.0']) => {
  let c = newComposition();
  for (const [n, v] of Object.entries({ ...TEXT, ...over })) c = setCompositionText(c, n, v).composition;
  c = setCompositionExclusions(c, ['No treatment choice.']).composition;
  c = setPathwayExclusions(c, DM.exclusions).composition;
  const avail = keys.map((key) => ({ key }));
  for (const k of keys) c = pickPathway(c, k, avail).composition;
  c = chooseStages(c, 'dm@0.1.0').composition;
  c = chooseStandard(c, '0.2.0').composition;
  return addExtraAnalytics(c, PAIRED, 'optional', '^0.1.0').composition;
};
const run = (over, keys, skip, order) => composeAll(composition(over, keys), { workspace: workspace(skip, order) });

test('1 fixtures match MANIFEST.json (staleness guard)', () => {
  assert.equal(MANIFEST.files.length, 15);
  for (const f of MANIFEST.files) assert.equal(createHash('sha256').update(readFileSync(new URL(f.name, DIR))).digest('hex'), f.sha256, f.name);
  assert.match(MANIFEST.ccisCommit, /^[0-9a-f]{40}$/);
});

test('2 composition is ok and ready: ten members, six required, no shared concept, no blocker, no note', () => {
  const r = run();
  assert.ok(r.group.ok && r.group.ready, JSON.stringify(r.group));
  const members = r.group.group.members;
  assert.equal(members.length, 10);
  assert.equal(members.filter((m) => m.required === true).length, 6);
  assert.deepEqual(r.group.group.sharedConcepts ?? [], []);
  assert.ok(r.pathway.ok, JSON.stringify(r.pathway));
  assert.deepEqual(r.pathway.notes, []);
});

test('3 the group bytes equal dm-ckd.group.json', () => {
  assert.equal(run().group.bytes + '\n', raw('dm-ckd.group.json'));
});

test('4 the pathway bytes equal dm-ckd.pathway.json', () => {
  const p = run().pathway;
  assert.equal(p.bytes + '\n', raw('dm-ckd.pathway.json'));
  assert.deepEqual(p.pathway.entryForm.sections.map((s) => s.id), ['history', 'examination', 'assessment', 'diabetes', 'ckd']);
  assert.equal(p.pathway.contexts.length, 2);
  assert.deepEqual(p.pathway.manifest.references.slice(0, 3).map((x) => x.id), ['dm-ckd.group', 'dm', 'ckd']);
});

test('5 the checksums equal the CCIS market index entries', () => {
  const r = run();
  assert.equal(checksumOf(r.group.bytes), MANIFEST.indexEntries['dm-ckd.group'].checksum);
  assert.equal(checksumOf(r.pathway.bytes), MANIFEST.indexEntries['dm-ckd'].checksum);
});

test('6 element load order reversed gives equal bytes; pick order does set the member order', () => {
  const a = run(), b = run({}, undefined, null, [...ELEMENTS].reverse());
  assert.ok(b.pathway.ok, JSON.stringify(b));
  assert.equal(b.group.bytes, a.group.bytes);
  assert.equal(b.pathway.bytes, a.pathway.bytes);
  const c = run({}, ['ckd@0.1.0', 'dm@0.1.0']);
  assert.notEqual(c.group.bytes, a.group.bytes);
  assert.deepEqual(c.group.group.members.map((m) => m.element.id).sort(), a.group.group.members.map((m) => m.element.id).sort());
});

test('7 a missing element blocks the group and no pathway is built', () => {
  const r = run({}, undefined, 'ckd.core');
  assert.equal(r.pathway, null);
  assert.equal(r.group.ok, false);
  assert.ok(r.group.blockers.some((b) => b.status === 'missing-element'), JSON.stringify(r.group.blockers));
});

test('8 negative control: one changed author word changes the bytes', () => {
  const r = run({ rationale: 'Demonstration only!' });
  assert.notEqual(r.group.bytes + '\n', raw('dm-ckd.group.json'));
});
