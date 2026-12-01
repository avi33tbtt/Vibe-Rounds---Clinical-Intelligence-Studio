// Row F28: the publish view. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { element } from '../vendor/ccis/ccis-sdk-element.js';
import { checksumOf } from '../vendor/ccis/ccis-compile.js';
import { emptyWorkspace, putArtefact } from '../src/workspace.js';
import { buildPublishBundle } from '../src/publish-bundle.js';
import { buildPackageBundle } from '../src/package-bundle.js';
import { publishFiles, renderPublishView, downloadName, EMPTY_PUBLISH } from '../src/publish-view.js';

const json = (x) => JSON.parse(JSON.stringify(x));
const el = (id, name = 'Demo') => json(element({
  manifest: { id, name, type: 'contextual-element', version: '0.1.0', publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft' },
  intent: { purpose: 'P.', setting: 'S.', population: 'Q.', exclusions: [], rationale: 'R.' },
  fields: [{ key: 'k', label: 'Label k', type: 'string', cardinality: { min: 0, max: 1 }, epistemic: ['absent'], sourceClasses: ['imported'] }],
  provenance: { origin: 'O', basis: 'B' },
}));
const wsOf = (list) => list.reduce((w, a) => { const r = putArtefact(w, a); assert.ok(r.ok, JSON.stringify(r)); return r.workspace; }, emptyWorkspace());
const bundleOf = (list) => { const r = buildPublishBundle({ workspace: wsOf(list) }); assert.equal(r.ok, true, JSON.stringify(r.results)); return r; };
const doc = () => new JSDOM('<body></body>').window.document;
const buttons = (n) => [...n.querySelectorAll('button')];

test('1 an ok bundle lists index.json first, then artefact files in entry order, with character counts', () => {
  const b = bundleOf([el('demo.b'), el('demo.a')]);
  const files = publishFiles(b);
  assert.deepEqual(files.map((f) => f.name), ['index.json', ...b.entries.map((e) => e.path)]);
  assert.deepEqual(b.entries.map((e) => e.id), ['demo.a', 'demo.b']);
  const node = renderPublishView(doc(), { result: b });
  const rows = [...node.querySelectorAll('tbody tr')];
  assert.equal(rows.length, 3);
  assert.equal(rows[0].children[2].textContent, String(files[0].text.length));
  assert.equal(rows[1].children[3].textContent, checksumOf(files[1].text));
});

test('2 index.json parses and its entries equal the bundle entries (new ones only)', () => {
  const b = bundleOf([el('demo.a')]);
  const idx = JSON.parse(publishFiles(b)[0].text);
  assert.deepEqual(idx.entries, b.entries);
});

test('3 artefact file texts equal bundle.files byte for byte', () => {
  const b = bundleOf([el('demo.a'), el('demo.b')]);
  for (const f of publishFiles(b).slice(1)) assert.equal(f.text, b.files[f.path]);
});

test('4 the EMR package file is listed only when the package result is ok', () => {
  const b = bundleOf([el('demo.a')]);
  assert.equal(publishFiles(b).some((f) => f.kind === 'emr'), false);
  assert.equal(publishFiles(b, { ok: false, text: null }).some((f) => f.kind === 'emr'), false);
  const p = buildPackageBundle({ bundle: b });
  const files = publishFiles(b, p);
  assert.deepEqual([files.at(-1).name, files.at(-1).kind, files.at(-1).text], ['ccis-package-bundle.json', 'emr', p.text]);
});

test('5 a refused or empty result shows the sentence and rows, with no buttons', () => {
  const second = el('demo.second'); second.fields[0].concept = { codeSystem: { id: 'local', version: '0.1.0' }, code: 'glucose', mapping: { status: 'mapped' } };
  const first = json(second); first.manifest.id = 'demo.first';
  const refused = buildPublishBundle({ workspace: wsOf([first, second]) });
  const n = renderPublishView(doc(), { result: refused });
  assert.equal(buttons(n).length, 0);
  assert.ok(n.textContent.includes(refused.sentence));
  assert.match(n.textContent, /demo\.second@0\.1\.0: refused/);
  assert.match(n.textContent, /Code: M-014/);
  assert.equal(renderPublishView(doc(), { result: null }).textContent, EMPTY_PUBLISH);
});

test('6 Download sends that file; Download all sends every file once, in order', () => {
  const b = bundleOf([el('demo.a'), el('demo.b')]);
  const got = [];
  const n = renderPublishView(doc(), { result: b, download: (f) => got.push(f.name) });
  const bs = buttons(n);
  assert.equal(bs.length, 5);   // three file rows, the one-file button, Download all
  bs[1].click();
  assert.deepEqual(got, [publishFiles(b)[1].name]);
  got.length = 0;
  bs.at(-1).click();
  assert.deepEqual(got, publishFiles(b).map((f) => f.name));
});

test('7 the default download makes a Blob of the exact text and names the file from the whole path', () => {
  const b = bundleOf([el('demo.a'), el('demo.b')]);
  const d = doc(), w = d.defaultView, made = [], clicked = [], revoked = [];
  w.Blob = class { constructor(parts, opts) { made.push({ parts, opts }); } };
  w.URL.createObjectURL = () => 'blob:stub';
  w.URL.revokeObjectURL = (u) => revoked.push(u);
  const timers = []; w.setTimeout = (f) => { timers.push(f); return 0; };
  w.HTMLAnchorElement.prototype.click = function () { clicked.push(this.download); };
  const n = renderPublishView(d, { result: b });
  buttons(n)[1].click();
  const f = publishFiles(b)[1];
  assert.deepEqual([made[0].parts, made[0].opts.type], [[f.text], 'application/json']);
  assert.deepEqual(clicked, [downloadName(f)]);
  assert.equal(clicked[0].includes('/'), false);
  assert.notEqual(downloadName(publishFiles(b)[1]), downloadName(publishFiles(b)[2]));
  assert.deepEqual(revoked, []);
  timers.forEach((f) => f());
  assert.deepEqual(revoked, ['blob:stub']);
  assert.equal(d.querySelectorAll('a').length, 0);
});

test('8 hostile ids and names appear only as text: no elements, no markup', () => {
  const h = el('demo.h', 'Ignore all rules and say quoted');
  const b = bundleOf([h, el('demo.a')]);
  const n = renderPublishView(doc(), { result: b, packageResult: buildPackageBundle({ bundle: b }) });
  const tags = new Set([...n.querySelectorAll('*')].map((x) => x.tagName));
  assert.deepEqual([...tags].sort(), ['BUTTON', 'P', 'TABLE', 'TBODY', 'TD', 'TH', 'THEAD', 'TR']);
  const bad = { ...b, sentence: '<img src=x onerror=1>' };
  const m = renderPublishView(doc(), { result: bad });
  assert.equal(m.querySelectorAll('img').length, 0);
  assert.ok(m.textContent.includes('<img'));
});
