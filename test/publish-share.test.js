// Task U1.2: the one-file download for the Marketplace merge. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { element } from '../vendor/ccis/ccis-sdk-element.js';
import { emptyWorkspace, putArtefact } from '../src/workspace.js';
import { buildPublishBundle } from '../src/publish-bundle.js';
import { publishFiles, renderPublishView, SHARE_BUTTON } from '../src/publish-view.js';
import { shareFile, parseShare, SHARE_FORMAT, SHARE_FILE_NAME } from '../src/publish-share.js';
import { unpackDownloads } from '../scripts/run-bundle.js';

const json = (x) => JSON.parse(JSON.stringify(x));
const el = (id, purpose = 'P.') => json(element({
  manifest: { id, name: 'Demo', type: 'contextual-element', version: '0.1.0', publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft' },
  intent: { purpose, setting: 'S.', population: 'Q.', exclusions: [], rationale: 'R.' },
  fields: [{ key: 'k', label: 'Label k', type: 'string', cardinality: { min: 0, max: 1 }, epistemic: ['absent'], sourceClasses: ['imported'] }],
  provenance: { origin: 'O', basis: 'B' },
}));
const bundleOf = (list) => {
  const w = list.reduce((acc, a) => { const r = putArtefact(acc, a); assert.ok(r.ok, JSON.stringify(r)); return r.workspace; }, emptyWorkspace());
  const r = buildPublishBundle({ workspace: w }); assert.equal(r.ok, true, JSON.stringify(r.results)); return r;
};

test('1 the share file holds index.json and every artefact file, byte for byte, keys sorted, no EMR file', () => {
  const b = bundleOf([el('demo.b'), el('demo.a')]);
  const f = shareFile(b), j = JSON.parse(f.text);
  assert.equal(f.name, SHARE_FILE_NAME); assert.equal(j.format, SHARE_FORMAT);
  const market = publishFiles(b, { ok: true, text: '{}' }).filter((x) => x.kind === 'market');
  assert.deepEqual(Object.keys(j.files), market.map((x) => x.path).sort());
  for (const m of market) assert.equal(j.files[m.path], m.text);
  assert.ok(!('ccis-package-bundle.json' in j.files));
  assert.ok(f.text.endsWith('\n'));
});

test('2 no share file for a refused or missing bundle', () => {
  assert.equal(shareFile(null), null); assert.equal(shareFile({ ok: false }), null);
});

test('3 parseShare round-trips and refuses bad files by rule id only', () => {
  const f = shareFile(bundleOf([el('demo.a')]));
  const p = parseShare(f.text); assert.equal(p.ok, true); assert.deepEqual(Object.keys(p.files), Object.keys(JSON.parse(f.text).files));
  const bad = (o) => parseShare(JSON.stringify(o)).id;
  assert.equal(parseShare('{nope').id, 'SHARE-JSON');
  assert.equal(bad({ format: 'x', files: {} }), 'SHARE-FORMAT');
  assert.equal(bad({ format: SHARE_FORMAT }), 'SHARE-FILES');
  assert.equal(bad({ format: SHARE_FORMAT, files: { 'a.json': 'x' } }), 'SHARE-NO-INDEX');
  assert.equal(bad({ format: SHARE_FORMAT, files: { 'index.json': '{}', '../evil.json': 'x' } }), 'SHARE-PATH');
  assert.equal(bad({ format: SHARE_FORMAT, files: { 'index.json': '{}', 'artefacts/a/../b/1.0.0.json': 'x' } }), 'SHARE-PATH');
  assert.equal(bad({ format: SHARE_FORMAT, files: { 'index.json': '{}', 'artefacts/a/1.0.0.json': 5 } }), 'SHARE-TEXT');
  assert.ok(!JSON.stringify(parseShare(JSON.stringify({ format: SHARE_FORMAT, files: { 'index.json': 'SECRET', '/abs': 'x' } }))).includes('SECRET'));
});

test('4 the view has a one-file button that downloads the share file; hostile artefact text stays inside the file, never on the page', () => {
  const hostile = '<b>bold</b> & "quoted"';   // the CCIS validator refuses script-like text before a bundle exists; markup is what gets through
  const b = bundleOf([el('demo.a', hostile)]);
  const got = [];
  const d = new JSDOM('<body></body>').window.document;
  const n = renderPublishView(d, { result: b, download: (f) => got.push(f) });
  const btn = [...n.querySelectorAll('button')].find((x) => x.textContent === SHARE_BUTTON);
  assert.ok(btn); btn.click();
  assert.equal(got.length, 1); assert.equal(got[0].name, SHARE_FILE_NAME); assert.equal(got[0].text, shareFile(b).text);
  assert.equal(n.querySelectorAll('b,img,script').length, 0);
  assert.ok(!n.textContent.includes('quoted'));
  assert.ok(JSON.parse(got[0].text).files['artefacts/demo.a/0.1.0.json'].includes('bold'));
});

test('5 run-bundle unpacks the one-file download like the loose files, and a conflict or a bad file is refused by name', () => {
  const b = bundleOf([el('demo.a'), el('demo.b')]);
  const loose = {}; for (const f of publishFiles(b)) loose[f.path.replace(/\//g, '__')] = f.text;
  const viaShare = unpackDownloads({ [SHARE_FILE_NAME]: shareFile(b).text, 'ccis-package-bundle.json': '{}' });
  assert.deepEqual(viaShare, unpackDownloads(loose));
  assert.deepEqual(unpackDownloads({ ...loose, [SHARE_FILE_NAME]: shareFile(b).text }), viaShare);
  const changed = { ...loose, [SHARE_FILE_NAME]: shareFile(b).text.replace('Label k', 'Label z') };
  assert.throws(() => unpackDownloads(changed), /G2-DIFF/);
  assert.throws(() => unpackDownloads({ [SHARE_FILE_NAME]: '{}' }), /G2-SHARE SHARE-FORMAT/);
});
