// Row F27: the publish bundle model. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { element } from '../vendor/ccis/ccis-sdk-element.js';
import { rulePack } from '../vendor/ccis/ccis-sdk-rules.js';
import { emptyMarket, publishArtefact, indexText } from '../vendor/ccis/ccis-market.js';
import { checksumOf, canonicalize } from '../vendor/ccis/ccis-compile.js';
import { loadCatalogue } from '../src/catalogue.js';
import { emptyWorkspace, putArtefact } from '../src/workspace.js';
import { newPathwayForm, setText, pickElement, pathwayFromForm } from '../src/pathway-form.js';
import { buildPublishBundle, BUNDLE_SENTENCES, BUNDLE_FORMAT } from '../src/publish-bundle.js';

const json = (x) => JSON.parse(JSON.stringify(x));
const bind = (code) => ({ codeSystem: { id: 'local', version: '0.1.0' }, code, display: 'Demo', mapping: { status: 'mapped' } });
const el = (id, key, concept, purpose = 'P.') => json(element({
  manifest: { id, name: 'Demo', type: 'contextual-element', version: '0.1.0', publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft' },
  intent: { purpose, setting: 'S.', population: 'Q.', exclusions: [], rationale: 'R.' },
  fields: [{ key, label: `Label ${key}`, type: 'string', cardinality: { min: 0, max: 1 }, epistemic: ['absent'], sourceClasses: ['imported'], ...(concept ? { concept: bind(concept) } : {}) }],
  provenance: { origin: 'O', basis: 'B' },
}));
const pw = (id, els) => { let f = newPathwayForm(); for (const [n, v] of Object.entries({ id, name: id, version: '0.1.0', publisherName: 'Synthetic', scope: 'Scope.', intendedUse: 'Use.' })) f = setText(f, n, v).form; for (const e of els) f = pickElement(f, e).form; const r = pathwayFromForm(f); assert.ok(r.ok, JSON.stringify(r)); return json(r.artefact); };
const ref = (id) => ({ ref: 'input', id });
const pack = (path) => json(rulePack({
  manifest: { id: 'demo.rules', name: 'Rules', type: 'rule-pack', version: '0.1.0', publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft' },
  class: 'data-quality', scope: { pathways: [{ type: 'pathway', id: path, range: '0.1.0' }] },
  inputs: [{ id: 'a', concept: 'demo.a', read: 'latest' }], parameters: [],
  rules: [{ id: 'rMissing', kind: 'missing', severity: 'info', when: { op: 'not', args: [{ op: 'is-present', args: [ref('a')] }] }, message: { template: 'No value.' } }],
  tests: ['fires', 'does-not-fire', 'not-evaluated'].map((expect, i) => ({ id: `c${i}`, rule: 'rMissing', fixture: `f${i}`, synthetic: true, enables: [], expect })),
  provenance: { origin: 'Synthetic origin', basis: 'Synthetic basis' }, sourceNote: 'Synthetic note.',
}));
const wsOf = (list) => list.reduce((w, a) => { const r = putArtefact(w, a); assert.ok(r.ok, JSON.stringify(r)); return r.workspace; }, emptyWorkspace());
const A = el('demo.a', 'a'), B = el('demo.b', 'b');
const P = pw('demo.path', [A, B]);
const catalogueOf = (list) => {
  let m = emptyMarket();
  for (const a of list) { const r = publishArtefact({ market: m, artefact: a }); assert.ok(r.ok, JSON.stringify(r)); m = r.market; }
  const r = loadCatalogue([{ path: 'market/index.json', text: indexText(m) }, ...Object.entries(m.files).map(([p, text]) => ({ path: `market/${p}`, text }))]);
  assert.ok(r.ok, JSON.stringify(r));
  return r.catalogue;
};

test('1 elements and a pathway publish in dependency order whatever the workspace order or ids', () => {
  const early = pw('aaa.path', [A, B]); // its id sorts before its elements
  const r = buildPublishBundle({ workspace: wsOf([pack('aaa.path'), early, B, A]) });
  assert.equal(r.ok, true, JSON.stringify(r.results));
  assert.deepEqual(r.results.map((x) => x.key), ['demo.a@0.1.0', 'demo.b@0.1.0', 'aaa.path@0.1.0', 'demo.rules@0.1.0']);
  assert.deepEqual(r.results.map((x) => x.outcome), ['published', 'published', 'published', 'published']);
  assert.equal(r.manifest.format, BUNDLE_FORMAT);
  assert.deepEqual(r.manifest.entries.map((e) => e.id), ['aaa.path', 'demo.a', 'demo.b', 'demo.rules']);
});

test('2 files hold only the new files and each file checksum equals its entry; base files are not repeated', () => {
  const cat = catalogueOf([A, B]);
  const r = buildPublishBundle({ workspace: wsOf([A, B, P]), catalogue: cat });
  assert.equal(r.ok, true, JSON.stringify(r.results));
  assert.deepEqual(r.entries.map((e) => e.id), ['demo.path']);
  assert.deepEqual(Object.keys(r.files), [r.entries[0].path]);
  assert.equal(checksumOf(r.files[r.entries[0].path]), r.entries[0].checksum);
  assert.equal(r.manifest.base, checksumOf(indexText(cat.market)));
});

test('3 manifest and checksum are identical for the same input in another insertion order', () => {
  const a = buildPublishBundle({ workspace: wsOf([A, B, P]) });
  const b = buildPublishBundle({ workspace: wsOf([P, B, A]) });
  assert.equal(a.manifestChecksum, b.manifestChecksum);
  assert.equal(canonicalize(a.manifest).text, canonicalize(b.manifest).text);
  assert.equal(a.manifestChecksum, checksumOf(canonicalize(a.manifest).text));
  assert.equal(a.manifest.base, null);
});

test('4 an unchanged artefact adds no file; all unchanged says nothing new', () => {
  const cat = catalogueOf([A, B]);
  const some = buildPublishBundle({ workspace: wsOf([A, B, P]), catalogue: cat });
  assert.deepEqual(some.results.map((x) => x.outcome), ['unchanged', 'unchanged', 'published']);
  const none = buildPublishBundle({ workspace: wsOf([A, B]), catalogue: cat });
  assert.deepEqual([none.ok, none.outcome, none.sentence], [false, 'nothingNew', BUNDLE_SENTENCES.nothingNew]);
  assert.deepEqual([Object.keys(none.files), none.entries, none.manifest], [[], [], null]);
});

test('5 a refused artefact empties the bundle and keeps the M-code', () => {
  const second = el('demo.second', 's', 'glucose'), first = el('demo.first', 'f', 'glucose');
  const r = buildPublishBundle({ workspace: wsOf([first, second, A]) });
  assert.deepEqual([r.ok, r.outcome], [false, 'refused']);
  assert.equal(r.results.find((x) => x.key === 'demo.second@0.1.0').code, 'M-014');
  assert.deepEqual([Object.keys(r.files), r.entries, r.manifest, r.manifestChecksum], [[], [], null, null]);
  const changed = buildPublishBundle({ workspace: wsOf([el('demo.a', 'a', null, 'Other purpose.')]), catalogue: catalogueOf([A]) });
  assert.equal(changed.results[0].code, 'M-006');
  assert.equal(changed.sentence, BUNDLE_SENTENCES.refused);
});

test('6 keys limit the set; an unknown key and a non-publishable type are named skips', () => {
  const r = buildPublishBundle({ workspace: wsOf([A, B]), keys: ['demo.a@0.1.0', 'nope@9.9.9'] });
  assert.deepEqual(r.results.map((x) => [x.key, x.outcome, x.code ?? null]), [['nope@9.9.9', 'skipped', 'unknown-key'], ['demo.a@0.1.0', 'published', null]]);
  assert.deepEqual(r.entries.map((e) => e.id), ['demo.a']);
  const odd = { manifest: { id: 'demo.term', name: 'T', type: 'terminology-package', version: '0.1.0', publisher: { name: 'S' }, standard: { version: '0.1.0' }, status: 'draft' } };
  const w = putArtefact(emptyWorkspace(), odd);
  assert.equal(w.ok, true);
  const s = buildPublishBundle({ workspace: w.workspace });
  assert.deepEqual([s.outcome, s.results[0].code], ['empty', 'type-not-publishable']);
});

test('7 an empty or missing workspace says the nothing-to-publish sentence', () => {
  for (const input of [{ workspace: emptyWorkspace() }, {}, undefined]) {
    const r = buildPublishBundle(input);
    assert.deepEqual([r.ok, r.outcome, r.sentence], [false, 'empty', BUNDLE_SENTENCES.empty]);
  }
});

test('8 inputs are not changed and a refusal sentence quotes no artefact text', () => {
  const ws = wsOf([A, B]);
  const cat = catalogueOf([A]);
  const before = [JSON.stringify(ws), JSON.stringify(cat)];
  buildPublishBundle({ workspace: ws, catalogue: cat });
  assert.deepEqual([JSON.stringify(ws), JSON.stringify(cat)], before);
  const bad = el('demo.a', 'a', null, 'Contact me at jane.doe@example.com');
  const r = buildPublishBundle({ workspace: wsOf([bad]) });
  assert.equal(r.outcome, 'refused');
  assert.equal(JSON.stringify([r.sentence, r.results.map((x) => x.sentence)]).includes('jane'), false);
});
