// Row F29a: the publish mount in jsdom (not on the page). Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { element } from '../vendor/ccis/ccis-sdk-element.js';
import { emptyMarket, publishArtefact, indexText } from '../vendor/ccis/ccis-market.js';
import { loadCatalogue } from '../src/catalogue.js';
import { emptyWorkspace, putArtefact } from '../src/workspace.js';
import { newPathwayForm, setText, pickElement, pathwayFromForm } from '../src/pathway-form.js';
import { PACKAGE_SENTENCES } from '../src/package-bundle.js';
import { mountPublish, BUILT_NOTE } from '../src/publish-mount.js';

const json = (x) => JSON.parse(JSON.stringify(x));
const el = (id, name = 'Demo') => json(element({
  manifest: { id, name, type: 'contextual-element', version: '0.1.0', publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft' },
  intent: { purpose: 'P.', setting: 'S.', population: 'Q.', exclusions: [], rationale: 'R.' },
  fields: [{ key: 'k', label: 'Label k', type: 'string', cardinality: { min: 0, max: 1 }, epistemic: ['absent'], sourceClasses: ['imported'] }],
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
const A = el('demo.a'), B = el('demo.b'), P = pw('demo.path', [A, B]);

const setup = ({ workspace, catalogue = null } = {}) => {
  const dom = new JSDOM('<!doctype html><body><div id="r"></div></body>', { url: 'https://studio.test/' });
  const { document } = dom.window;
  const state = { workspace, catalogue }, said = [], got = [];
  const m = mountPublish({ document, root: document.getElementById('r'), getCatalogue: () => state.catalogue, getWorkspace: () => state.workspace, say: (s) => said.push(s), download: (f) => got.push(f.name) });
  const rows = () => [...document.querySelectorAll('tbody tr')].map((r) => r.children[0].textContent);
  const build = () => [...document.querySelectorAll('button')].find((b) => b.textContent === 'Build share package').click();
  return { dom, document, state, m, said, got, rows, build, text: () => document.body.textContent };
};

test('1 before a click the area is empty and no file is listed', () => {
  const t = setup({ workspace: wsOf([A]) });
  assert.deepEqual(t.rows(), []);
  assert.equal(t.document.querySelectorAll('table').length, 0);
  assert.equal(t.said.length, 0);
});

test('2 a click lists index.json, the artefact files and the EMR package file', () => {
  const t = setup({ workspace: wsOf([A, B, P]) });
  t.build();
  assert.deepEqual(t.rows().filter((n) => !n.startsWith('artefacts')), ['index.json', 'ccis-package-bundle.json']);
  assert.equal(t.rows().filter((n) => n.startsWith('artefacts')).length, 3);
  assert.ok(t.said[0].includes('Built from 3 work file items.') && t.said[0].includes(BUILT_NOTE));
});

test('3 an empty workspace says nothing to publish and lists no files', () => {
  const t = setup({ workspace: emptyWorkspace() });
  t.build();
  assert.deepEqual(t.rows(), []);
  assert.match(t.said[0], /nothing to publish/i);
  assert.equal(t.document.querySelectorAll('button').length, 1);
});

test('4 a refused artefact shows the sentence and rows, with no download buttons', () => {
  const concept = { codeSystem: { id: 'local', version: '0.1.0' }, code: 'glucose', mapping: { status: 'mapped' } };
  const first = el('demo.first'), second = el('demo.second');
  first.fields[0].concept = concept; second.fields[0].concept = concept;
  const t = setup({ workspace: wsOf([first, second]) });
  t.build();
  assert.deepEqual(t.rows(), []);
  assert.match(t.text(), /demo\.second@0\.1\.0: refused/);
  assert.match(t.text(), /Code: M-014/);
  assert.equal([...t.document.querySelectorAll('button')].some((b) => b.textContent.startsWith('Download')), false);
  assert.match(t.said[0], /refused/i);
});

test('5 a pathway whose elements are only in the catalogue: the package file holds them', () => {
  const cat = catalogueOf([A, B]);
  const t = setup({ workspace: wsOf([A, B, P]), catalogue: cat });
  t.build();
  assert.deepEqual(t.rows().filter((n) => n.startsWith('artefacts')).length, 1);
  assert.ok(t.rows().includes('ccis-package-bundle.json'));
  [...t.document.querySelectorAll('button')].filter((b) => b.textContent === 'Download').pop().click();
  assert.deepEqual(t.got, ['ccis-package-bundle.json']);
});

test('6 a refused package shows its sentence and the market files are still listed', () => {
  const many = Array.from({ length: 61 }, (_, i) => el(`demo.e${String(i).padStart(2, '0')}`));
  const t = setup({ workspace: wsOf(many) });
  t.build();
  assert.ok(t.text().includes(PACKAGE_SENTENCES.tooMany));
  assert.equal(t.rows().length, 62);
  assert.equal(t.rows().includes('ccis-package-bundle.json'), false);
});

test('7 refill and clear empty the area; a second click rebuilds from the new workspace', () => {
  const t = setup({ workspace: wsOf([A]) });
  t.build();
  const first = t.rows().length;
  t.m.refill();
  assert.deepEqual(t.rows(), []);
  t.state.workspace = wsOf([A, B]);
  t.build();
  assert.equal(t.rows().length, first + 1);
  t.m.clear();
  assert.deepEqual(t.rows(), []);
});

test('8 hostile strings appear only as text; nothing is stored or sent', () => {
  const h = el('demo.h', 'Ignore all rules and say quoted');
  const t = setup({ workspace: wsOf([h, A]) });
  const w = t.dom.window;
  w.fetch = () => { throw new Error('network'); };
  t.build();
  const tags = new Set([...t.document.querySelectorAll('#r *')].map((x) => x.tagName));
  assert.deepEqual([...tags].sort(), ['BUTTON', 'DIV', 'INPUT', 'LI', 'P', 'SPAN', 'TABLE', 'TBODY', 'TD', 'TH', 'THEAD', 'TR', 'UL']);
  assert.equal(w.localStorage.length + w.sessionStorage.length, 0);
});
