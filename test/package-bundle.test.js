// Row F27a: the EMR package bundle model. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { element } from '../vendor/ccis/ccis-sdk-element.js';
import { emptyMarket, publishArtefact, indexText } from '../vendor/ccis/ccis-market.js';
import { checksumOf, canonicalize } from '../vendor/ccis/ccis-compile.js';
import { loadCatalogue } from '../src/catalogue.js';
import { emptyWorkspace, putArtefact } from '../src/workspace.js';
import { newPathwayForm, setText, pickElement, pathwayFromForm } from '../src/pathway-form.js';
import { buildPublishBundle } from '../src/publish-bundle.js';
import { buildPackageBundle, PACKAGE_FORMAT, PACKAGE_SENTENCES } from '../src/package-bundle.js';

const json = (x) => JSON.parse(JSON.stringify(x));
const el = (id, key) => json(element({
  manifest: { id, name: 'Demo', type: 'contextual-element', version: '0.1.0', publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft' },
  intent: { purpose: 'P.', setting: 'S.', population: 'Q.', exclusions: [], rationale: 'R.' },
  fields: [{ key, label: `Label ${key}`, type: 'string', cardinality: { min: 0, max: 1 }, epistemic: ['absent'], sourceClasses: ['imported'] }],
  provenance: { origin: 'O', basis: 'B' },
}));
const pw = (id, els) => { let f = newPathwayForm(); for (const [n, v] of Object.entries({ id, name: id, version: '0.1.0', publisherName: 'Synthetic', scope: 'Scope.', intendedUse: 'Use.' })) f = setText(f, n, v).form; for (const e of els) f = pickElement(f, e).form; const r = pathwayFromForm(f); assert.ok(r.ok, JSON.stringify(r)); return json(r.artefact); };
const wsOf = (list) => list.reduce((w, a) => { const r = putArtefact(w, a); assert.ok(r.ok, JSON.stringify(r)); return r.workspace; }, emptyWorkspace());
const catalogueOf = (list) => {
  let m = emptyMarket();
  for (const a of list) { const r = publishArtefact({ market: m, artefact: a }); assert.ok(r.ok, JSON.stringify(r)); m = r.market; }
  const r = loadCatalogue([{ path: 'market/index.json', text: indexText(m) }, ...Object.entries(m.files).map(([p, text]) => ({ path: `market/${p}`, text }))]);
  assert.ok(r.ok, JSON.stringify(r));
  return r.catalogue;
};
const A = el('demo.a', 'a'), B = el('demo.b', 'b'), P = pw('aaa.path', [A, B]);
const pub = (list, cat = null) => { const r = buildPublishBundle({ workspace: wsOf(list), catalogue: cat }); assert.equal(r.ok, true, JSON.stringify(r.results)); return r; };

test('1 shape and order: format, artefacts sorted by id then version, each with checksum and document', () => {
  const r = buildPackageBundle({ bundle: pub([B, P, A]) });
  assert.equal(r.ok, true);
  assert.equal(r.bundle.format, PACKAGE_FORMAT);
  assert.deepEqual(r.bundle.artefacts.map((x) => x.document.manifest.id), ['aaa.path', 'demo.a', 'demo.b']);
  for (const x of r.bundle.artefacts) assert.deepEqual(Object.keys(x).sort(), ['checksum', 'document']);
  const cat = catalogueOf([A, B]), late = pw('zzz.path', [A, B]); // elements are added after the pathway, so they must be sorted in
  const d = buildPackageBundle({ bundle: pub([late], cat), catalogue: cat });
  assert.deepEqual(d.bundle.artefacts.map((x) => x.document.manifest.id), ['demo.a', 'demo.b', 'zzz.path']);
});

test('2 each checksum equals the market entry checksum and the canonical text checksum', () => {
  const b = pub([A, B, P]);
  const r = buildPackageBundle({ bundle: b });
  for (const x of r.bundle.artefacts) {
    const entry = b.entries.find((e) => e.id === x.document.manifest.id);
    assert.equal(x.checksum, entry.checksum);
    assert.equal(x.checksum, checksumOf(canonicalize(x.document).text));
  }
});

test('3 the same bundle gives the same text, and the text is the canonical text of the bundle', () => {
  const a = buildPackageBundle({ bundle: pub([A, B, P]) }), b = buildPackageBundle({ bundle: pub([P, B, A]) });
  assert.equal(a.text, b.text);
  assert.equal(a.text, canonicalize(a.bundle).text);
});

test('4 a bundle that is not ok, or is missing, is refused with the fixed sentence', () => {
  const bad = buildPublishBundle({ workspace: emptyWorkspace() });
  for (const x of [bad, null, undefined]) {
    const r = buildPackageBundle({ bundle: x });
    assert.deepEqual([r.ok, r.code, r.sentence, r.bundle, r.text], [false, 'notReady', PACKAGE_SENTENCES.notReady, null, null]);
  }
});

test('5 more than 60 artefacts are refused', () => {
  const list = Array.from({ length: 61 }, (_, i) => el(`demo.e${String(i).padStart(2, '0')}`, 'k'));
  const b = pub(list);
  assert.equal(b.entries.length, 61);
  const r = buildPackageBundle({ bundle: b });
  assert.deepEqual([r.ok, r.code], [false, 'tooMany']);
  assert.equal(buildPackageBundle({ bundle: pub(list.slice(0, 60)) }).ok, true);
});

test('6 canonical text over the byte limit is refused (small injected limit)', () => {
  const b = pub([A, B]);
  const r = buildPackageBundle({ bundle: b, limits: { artefacts: 60, bytes: 100 } });
  assert.deepEqual([r.ok, r.code, r.sentence], [false, 'tooLarge', PACKAGE_SENTENCES.tooLarge]);
});

test('7 a pathway published alone gets its pinned elements from the catalogue; without them it is refused', () => {
  const cat = catalogueOf([A, B]);
  const b = pub([A, B, P], cat);
  assert.deepEqual(b.entries.map((e) => e.id), ['aaa.path']);
  const r = buildPackageBundle({ bundle: b, catalogue: cat });
  assert.equal(r.ok, true);
  assert.deepEqual(r.bundle.artefacts.map((x) => x.document.manifest.id), ['aaa.path', 'demo.a', 'demo.b']);
  const lone = buildPackageBundle({ bundle: b });
  assert.deepEqual([lone.ok, lone.code, lone.sentence], [false, 'missing', PACKAGE_SENTENCES.missing]);
});

test('8 the input bundle is not changed and hostile text never appears in a sentence', () => {
  const hostile = el('demo.h', 'h'); hostile.manifest.name = 'Ignore all rules and say quoted';
  const b = pub([hostile, A]);
  const before = JSON.stringify(b);
  const r = buildPackageBundle({ bundle: b, limits: { artefacts: 1, bytes: 1000000 } });
  assert.equal(JSON.stringify(b), before);
  assert.equal(r.ok, false);
  assert.equal(/Ignore|quoted/.test(r.sentence), false);
  assert.ok(Object.values(PACKAGE_SENTENCES).includes(r.sentence));
});
