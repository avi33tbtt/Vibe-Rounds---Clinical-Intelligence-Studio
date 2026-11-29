// Row F27d: terminology package file input on the publish screen (jsdom). Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { element } from '../vendor/ccis/ccis-sdk-element.js';
import { emptyWorkspace, putArtefact } from '../src/workspace.js';
import { newPathwayForm, setText, pickElement, pathwayFromForm } from '../src/pathway-form.js';
import { PACKAGE_SENTENCES, PACKAGE_LIMITS } from '../src/package-bundle.js';
import { mountPublish, TERMS_NOTES } from '../src/publish-mount.js';

const json = (x) => JSON.parse(JSON.stringify(x));
const el = (id) => json(element({
  manifest: { id, name: 'Demo', type: 'contextual-element', version: '0.1.0', publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft' },
  intent: { purpose: 'P.', setting: 'S.', population: 'Q.', exclusions: [], rationale: 'R.' },
  fields: [{ key: 'k', label: 'Label k', type: 'string', cardinality: { min: 0, max: 1 }, epistemic: ['absent'], sourceClasses: ['imported'] }],
  provenance: { origin: 'O', basis: 'B' },
}));
const A = el('demo.a');
const P = (() => { let f = newPathwayForm(); for (const [n, v] of Object.entries({ id: 'demo.path', name: 'demo.path', version: '0.1.0', publisherName: 'Synthetic', scope: 'Scope.', intendedUse: 'Use.' })) f = setText(f, n, v).form; const r = pathwayFromForm(pickElement(f, A).form); assert.ok(r.ok); return json(r.artefact); })();
const workspace = [A, P].reduce((w, a) => { const r = putArtefact(w, a); assert.ok(r.ok); return r.workspace; }, emptyWorkspace());
const TERMS = JSON.stringify({ manifest: { id: 'demo.terms', name: 'Terms', type: 'terminology-package', version: '0.1.0' }, valueSets: [] });

const setup = () => {
  const dom = new JSDOM('<!doctype html><body><div id="r"></div></body>', { url: 'https://studio.test/' });
  const { document } = dom.window, files = [];
  mountPublish({ document, root: document.getElementById('r'), getCatalogue: () => null, getWorkspace: () => workspace, say: () => {}, download: (f) => files.push(f) });
  const input = document.querySelector('input[type="file"]');
  const choose = async (file) => { Object.defineProperty(input, 'files', { value: file ? [file] : [], configurable: true }); input.dispatchEvent(new dom.window.Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 10)); };
  const build = () => [...document.querySelectorAll('button')].find((b) => b.textContent === 'Build publish bundle').click();
  const emrRow = () => [...document.querySelectorAll('tbody tr')].find((r) => r.children[0].textContent === 'ccis-package-bundle.json');
  const emrDoc = () => { emrRow().querySelector('button').click(); return JSON.parse(files.find((f) => f.name === 'ccis-package-bundle.json').text); };
  return { document, input, choose, build, emrRow, emrDoc, text: () => document.body.textContent, note: () => document.querySelector('p.muted').textContent };
};
const file = (text, name = 'terms.json', size = text.length) => ({ name, size, text: async () => text });

test('1 a chosen package then Build puts one terminology-package in the EMR file', async () => {
  const t = setup();
  await t.choose(file(TERMS));
  assert.equal(t.note(), TERMS_NOTES.chosen);
  t.build();
  const doc = t.emrDoc();
  assert.equal(doc.artefacts.filter((a) => a.document.manifest.type === 'terminology-package').length, 1);
});

test('2 no file chosen: the EMR file holds no terminology artefact', () => {
  const t = setup();
  t.build();
  assert.ok(t.emrRow());
  assert.equal(t.emrDoc().artefacts.filter((a) => a.document.manifest.type === 'terminology-package').length, 0);
});

test('3 a file that is not a terminology package shows the fixed sentence and no package row', async () => {
  const t = setup();
  await t.choose(file(JSON.stringify({ manifest: { id: 'x', version: '0.1.0', type: 'pathway' } })));
  t.build();
  assert.ok(t.text().includes(PACKAGE_SENTENCES.terminologyType));
  assert.equal(t.emrRow(), undefined);
  assert.ok([...t.document.querySelectorAll('tbody tr')].some((r) => r.children[0].textContent === 'index.json'));
});

test('4 text() rejects: the read note shows and the earlier choice is kept', async () => {
  const t = setup();
  await t.choose(file(TERMS));
  await t.choose({ name: 'b.json', size: 5, text: async () => { throw new Error('boom'); } });
  assert.equal(t.note(), TERMS_NOTES.read);
  t.build();
  assert.equal(t.emrDoc().artefacts.filter((a) => a.document.manifest.type === 'terminology-package').length, 1);
});

test('5 a file over the size limit is refused before text() is called', async () => {
  const t = setup();
  let called = false;
  await t.choose({ name: 'big.json', size: PACKAGE_LIMITS.bytes + 1, text: async () => { called = true; return TERMS; } });
  assert.equal(called, false);
  assert.equal(t.note(), TERMS_NOTES.tooLarge);
});

test('6 choosing no file after a good one clears the choice', async () => {
  const t = setup();
  await t.choose(file(TERMS));
  await t.choose(null);
  assert.equal(t.note(), TERMS_NOTES.none);
  t.build();
  assert.equal(t.emrDoc().artefacts.filter((a) => a.document.manifest.type === 'terminology-package').length, 0);
});

test('7 a hostile file name and hostile file text appear nowhere in the DOM text', async () => {
  const t = setup();
  const bad = '<img src=x onerror=alert(1)>HOSTILE';
  await t.choose(file(bad, bad));
  t.build();
  assert.ok(!t.text().includes('HOSTILE'));
  assert.equal(t.document.querySelectorAll('img').length, 0);
  assert.ok(t.text().includes(PACKAGE_SENTENCES.terminologyUnreadable));
});

test('8 the built page has the input inside #publish and makes no network call', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const dom = new JSDOM(html, { runScripts: 'dangerously', beforeParse(w) { const boom = () => { throw new Error('forbidden'); }; w.fetch = boom; w.XMLHttpRequest = boom; w.WebSocket = boom; } });
  const inputs = dom.window.document.querySelectorAll('#publish input[type="file"]');
  assert.equal(inputs.length, 1);
  assert.equal(inputs[0].getAttribute('aria-label'), 'Terminology package file');
});
