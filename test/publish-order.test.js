// Row F27b: inside one type the publish bundle puts an artefact after the same-type artefacts it references (ED-196).
// Prototype. Synthetic data only. Not for clinical use. Order only: no artefact byte changes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { element } from '../vendor/ccis/ccis-sdk-element.js';
import { emptyMarket, publishArtefact, indexText } from '../vendor/ccis/ccis-market.js';
import { loadCatalogue } from '../src/catalogue.js';
import { emptyWorkspace, putArtefact } from '../src/workspace.js';
import { newPathwayForm, setText, pickElement, pathwayFromForm } from '../src/pathway-form.js';
import { buildPublishBundle } from '../src/publish-bundle.js';

const json = (x) => JSON.parse(JSON.stringify(x));
const bind = (code) => ({ codeSystem: { id: 'local', version: '0.1.0' }, code, display: 'Demo', mapping: { status: 'mapped' } });
const el = (id, key) => json(element({
  manifest: { id, name: 'Demo', type: 'contextual-element', version: '0.1.0', publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft' },
  intent: { purpose: 'P.', setting: 'S.', population: 'Q.', exclusions: [], rationale: 'R.' },
  fields: [{ key, label: `Label ${key}`, type: 'string', cardinality: { min: 0, max: 1 }, epistemic: ['absent'], sourceClasses: ['imported'], concept: bind(`demo.${key}`) }],
  provenance: { origin: 'O', basis: 'B' },
}));
// A pathway; `uses` names other pathways it references (manifest.references, as a composed pathway does).
const pw = (id, els, uses = []) => {
  let f = newPathwayForm();
  for (const [n, v] of Object.entries({ id, name: id, version: '0.1.0', publisherName: 'Synthetic', scope: 'Scope.', intendedUse: 'Use.' })) f = setText(f, n, v).form;
  for (const e of els) f = pickElement(f, e).form;
  const r = pathwayFromForm(f); assert.ok(r.ok, JSON.stringify(r));
  const a = json(r.artefact);
  a.manifest.references = [...(a.manifest.references ?? []), ...uses.map((u) => ({ id: u, type: 'pathway', version: '0.1.0' }))];
  if (uses.length === 0 && a.manifest.references.length === 0) delete a.manifest.references;
  return a;
};
const wsOf = (list) => list.reduce((w, a) => { const r = putArtefact(w, a); assert.ok(r.ok, JSON.stringify(r)); return r.workspace; }, emptyWorkspace());
const catalogueOf = (list) => {
  let m = emptyMarket();
  for (const a of list) { const r = publishArtefact({ market: m, artefact: a }); assert.ok(r.ok, JSON.stringify(r)); m = r.market; }
  const r = loadCatalogue([{ path: 'market/index.json', text: indexText(m) }, ...Object.entries(m.files).map(([p, text]) => ({ path: `market/${p}`, text }))]);
  assert.ok(r.ok, JSON.stringify(r));
  return r.catalogue;
};
const A = el('demo.a', 'a'), B = el('demo.b', 'b');
const INNER = pw('demo.inner', [A, B]);
const OUTER = pw('aaa.outer', [A, B], ['demo.inner']); // its key sorts before the pathway it references
const pathways = (r) => r.results.filter((x) => x.key.includes('.inner') || x.key.includes('.outer') || /^[a-z]\.p@/.test(x.key)).map((x) => x.key);

test('1 a pathway that names another pathway is published after it, although its key sorts first', () => {
  const r = buildPublishBundle({ workspace: wsOf([OUTER, INNER, B, A]) });
  assert.equal(r.ok, true, JSON.stringify(r.results));
  assert.deepEqual(pathways(r), ['demo.inner@0.1.0', 'aaa.outer@0.1.0']);
  assert.ok(r.results.every((x) => x.outcome === 'published'));
});

test('2 the result is the same for any workspace insertion order', () => {
  const a = buildPublishBundle({ workspace: wsOf([OUTER, INNER, A, B]) });
  const b = buildPublishBundle({ workspace: wsOf([B, A, INNER, OUTER]) });
  assert.deepEqual(b.results, a.results);
  assert.equal(b.manifestChecksum, a.manifestChecksum);
});

test('3 pathways with no reference between them keep the plain key order', () => {
  const r = buildPublishBundle({ workspace: wsOf([pw('b.p', [A, B]), pw('a.p', [A, B]), A, B]) });
  assert.equal(r.ok, true);
  assert.deepEqual(pathways(r), ['a.p@0.1.0', 'b.p@0.1.0']);
});

test('4 a reference to an artefact outside the chosen set moves nothing; keys and a catalogue still work', () => {
  const r = buildPublishBundle({ workspace: wsOf([OUTER, INNER, A, B]), catalogue: catalogueOf([A, B, INNER]), keys: ['aaa.outer@0.1.0'] });
  assert.equal(r.ok, true, JSON.stringify(r.results));
  assert.deepEqual(r.results, [{ key: 'aaa.outer@0.1.0', outcome: 'published' }]);
});

test('5 two pathways naming each other do not loop or throw; the bundle is refused by the publisher', () => {
  const x = pw('x.p', [A, B], ['y.p']), y = pw('y.p', [A, B], ['x.p']);
  const r = buildPublishBundle({ workspace: wsOf([x, y, A, B]) });
  assert.equal(r.ok, false);
  assert.equal(r.outcome, 'refused');
  assert.ok(r.results.some((z) => z.outcome === 'refused' && /^M-\d{3}$/.test(z.code)));
});

test('6 inputs are not changed; no sentence quotes artefact text', () => {
  const w = wsOf([OUTER, INNER, A, B]);
  const before = JSON.stringify(w);
  const r = buildPublishBundle({ workspace: w });
  assert.equal(JSON.stringify(w), before);
  assert.ok(!JSON.stringify(r.sentence).includes('Scope.'));
});
