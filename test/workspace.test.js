// Row F4: the workspace model. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { element } from '../vendor/ccis/ccis-sdk-element.js';
import { checksumOf, canonicalize } from '../vendor/ccis/ccis-compile.js';
import { emptyWorkspace, putArtefact, removeArtefact, getArtefact, listArtefacts, saveWorkspace, loadWorkspace, WORKSPACE_REFUSALS, FORMAT } from '../src/workspace.js';

// The SDK builds drafts; a published status is set on a plain copy (the model does not validate, F12 does).
const withStatus = (a, status) => (status === 'draft' ? a : { ...JSON.parse(JSON.stringify(a)), manifest: { ...a.manifest, status } });
const mk = (id, version = '0.1.0', status = 'draft', purpose = 'Demonstration.') => withStatus(element({
  manifest: { id, name: 'Demo element', type: 'contextual-element', version, publisher: { name: 'Synthetic test publisher' }, standard: { version: '0.1.0' }, status: 'draft' },
  intent: { purpose, setting: 'Any.', population: 'Synthetic.', exclusions: [], rationale: 'Demonstration only.' },
  fields: [{ key: 'demoKey', label: 'Demo label', type: 'string', cardinality: { min: 0, max: 1 }, epistemic: ['absent'], sourceClasses: ['clinician-entered'] }],
  provenance: { origin: 'Demonstration', basis: 'None' },
}), status);
const put = (ws, a) => { const r = putArtefact(ws, a); assert.ok(r.ok, JSON.stringify(r)); return r.workspace; };
const plain = (a) => JSON.parse(JSON.stringify(a));

test('1 an empty workspace saves and loads back empty', () => {
  const ws = emptyWorkspace();
  assert.deepEqual(listArtefacts(ws), []);
  const r = loadWorkspace(saveWorkspace(ws));
  assert.ok(r.ok);
  assert.deepEqual(listArtefacts(r.workspace), []);
  assert.match(saveWorkspace(ws), /Prototype\. Synthetic data only\. Not for clinical use\./);
});

test('2 put, list (id then semver order), get and remove; the old workspace never changes', () => {
  let ws = emptyWorkspace();
  const w0 = ws;
  for (const [id, v] of [['dm.core', '0.10.0'], ['dm.core', '0.2.0'], ['ckd.core', '0.1.0']]) ws = put(ws, mk(id, v));
  assert.deepEqual(listArtefacts(ws).map((r) => r.key), ['ckd.core@0.1.0', 'dm.core@0.2.0', 'dm.core@0.10.0']);
  assert.equal(listArtefacts(w0).length, 0);
  assert.deepEqual(getArtefact(ws, 'ckd.core@0.1.0'), plain(mk('ckd.core')));
  assert.equal(getArtefact(ws, 'nope@0.1.0'), null);
  assert.equal(listArtefacts(removeArtefact(ws, 'dm.core@0.2.0')).length, 2);
  assert.equal(removeArtefact(ws, 'nope@0.1.0'), ws);
  assert.throws(() => { listArtefacts(ws)[0].key = 'x'; delete getArtefact(ws, 'ckd.core@0.1.0').manifest; }, TypeError);
});

test('3 a bad manifest, a bad type and a value that cannot canonicalise are refused with a code and no quoted value', () => {
  const ws = emptyWorkspace();
  const good = plain(mk('dm.core'));
  const cases = [
    [null, 'W-005'], [{}, 'W-005'],
    [{ ...good, manifest: { ...good.manifest, id: 'Bad Id <script>' } }, 'W-005'],
    [{ ...good, manifest: { ...good.manifest, version: '1.0' } }, 'W-005'],
    [{ ...good, manifest: { ...good.manifest, type: 'fhir-bundle' } }, 'W-005'],
    [{ ...good, extra: undefined }, 'W-005'],
    [{ ...good, extra: () => 1 }, 'W-005'],
  ];
  for (const [input, code] of cases) {
    const r = putArtefact(ws, input);
    assert.equal(r.ok, false);
    assert.equal(r.code, code);
    assert.equal(r.sentence, WORKSPACE_REFUSALS.find((x) => x.code === code).sentence);
    assert.doesNotMatch(JSON.stringify(r), /Bad Id|script|fhir/);
  }
});

test('4 a draft is replaced; a published version is refused (W-006); the same bytes again are accepted', () => {
  let ws = put(emptyWorkspace(), mk('dm.core', '0.1.0', 'draft', 'First.'));
  ws = put(ws, mk('dm.core', '0.1.0', 'draft', 'Second.'));
  assert.equal(listArtefacts(ws).length, 1);
  assert.equal(getArtefact(ws, 'dm.core@0.1.0').intent.purpose, 'Second.');
  const pub = put(emptyWorkspace(), mk('dm.core', '0.1.0', 'validated'));
  const r = putArtefact(pub, mk('dm.core', '0.1.0', 'validated', 'Changed.'));
  assert.equal(r.code, 'W-006');
  assert.equal(putArtefact(pub, mk('dm.core', '0.1.0', 'validated')).workspace, pub);
  assert.ok(putArtefact(pub, mk('dm.core', '0.2.0', 'draft')).ok);
});

test('5 save is deterministic and load of save is the same workspace, checksums equal checksumOf of the canonical text', () => {
  const a = put(put(emptyWorkspace(), mk('dm.core')), mk('ckd.core'));
  const b = put(put(emptyWorkspace(), mk('ckd.core')), mk('dm.core'));
  assert.equal(saveWorkspace(a), saveWorkspace(b));
  const r = loadWorkspace(saveWorkspace(a));
  assert.ok(r.ok);
  assert.deepEqual(listArtefacts(r.workspace), listArtefacts(a));
  assert.equal(saveWorkspace(r.workspace), saveWorkspace(a));
  for (const row of listArtefacts(a)) assert.equal(row.checksum, checksumOf(canonicalize(getArtefact(a, row.key)).text));
});

test('6 load refuses a changed byte (W-004), a wrong format, a duplicate key, a wrong key, bad text and 5 MB or more', () => {
  const text = saveWorkspace(put(emptyWorkspace(), mk('dm.core')));
  const file = JSON.parse(text);
  const code = (t) => loadWorkspace(t).code;
  assert.equal(code(text.replace('Demonstration.', 'Demonstratiom.')), 'W-004');
  assert.equal(code(JSON.stringify({ ...file, format: 'studio-workspace/2' })), 'W-003');
  assert.equal(code(JSON.stringify({ ...file, artefacts: [file.artefacts[0], file.artefacts[0]] })), 'W-007');
  assert.equal(code(JSON.stringify({ ...file, artefacts: [{ ...file.artefacts[0], key: 'other.id@0.1.0' }] })), 'W-005');
  assert.equal(code('not json'), 'W-001');
  assert.equal(code('{"format":"studio-workspace/1","format":"x","artefacts":[]}'), 'W-001');
  assert.equal(code('{"__proto__":1}'), 'W-001');
  assert.equal(code(42), 'W-001');
  assert.equal(code(`{"format":"${FORMAT}","artefacts":[],"pad":"${'x'.repeat(5_000_000)}"}`), 'W-002');
});

test('7 hostile strings survive save and load as plain data and are never interpreted', () => {
  const hostile = '<script>alert(1)</script> {{CSP}} $& __proto__ \u202e';
  let ws = put(emptyWorkspace(), mk('dm.core', '0.1.0', 'draft', hostile));
  ws = put(ws, mk('proto.test'));
  const r = loadWorkspace(saveWorkspace(ws));
  assert.ok(r.ok);
  assert.equal(getArtefact(r.workspace, 'dm.core@0.1.0').intent.purpose, hostile);
  assert.equal(({}).polluted, undefined);
  assert.equal(Object.getPrototypeOf(r.workspace.entries), null);
  const long = put(emptyWorkspace(), mk('dm.core', '0.1.0', 'draft', 'x'.repeat(200000)));
  assert.ok(loadWorkspace(saveWorkspace(long)).ok);
});

test('8 the module source has no clock, network, randomness or storage API', () => {
  const src = readFileSync(new URL('../src/workspace.js', import.meta.url), 'utf8').replace(/^\s*\/\/.*$/gm, '');
  for (const bad of [/\bDate\b/, /Math\.random/, /\bfetch\b/, /node:/, /localStorage|sessionStorage|indexedDB/, /getRandomValues|randomUUID/, /\beval\b|new Function/, /\bdocument\b|\bwindow\b/]) assert.doesNotMatch(src, bad);
});
