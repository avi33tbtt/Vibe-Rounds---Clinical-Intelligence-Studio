// Row F7: the built page with the catalogue wired in, run in jsdom. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { element } from '../vendor/ccis/ccis-sdk-element.js';
import { emptyMarket, publishArtefact, indexText } from '../vendor/ccis/ccis-market.js';
import { buildApp } from '../scripts/build-app.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const READY = 'Ready. No shared library is loaded and nothing has been run.';
const mk = (id) => JSON.parse(JSON.stringify(element({
  manifest: { id, name: 'Demo element', type: 'contextual-element', version: '0.1.0', publisher: { name: 'Synthetic test publisher' }, standard: { version: '0.1.0' }, status: 'draft' },
  intent: { purpose: 'Demonstration.', setting: 'Any.', population: 'Synthetic.', exclusions: [], rationale: 'Demonstration only.' },
  fields: [{ key: 'demoKey', label: 'Demo label', type: 'string', cardinality: { min: 0, max: 1 }, epistemic: ['absent'], sourceClasses: ['clinician-entered'] }],
  provenance: { origin: 'Demonstration', basis: 'None' },
})));
const market = (ids) => { let m = emptyMarket(); for (const id of ids) { const r = publishArtefact({ market: m, artefact: mk(id) }); assert.ok(r.ok, JSON.stringify(r)); m = r.market; } return m; };
const picked = (m) => [{ path: 'market/index.json', text: indexText(m) }, ...Object.entries(m.files).map(([p, text]) => ({ path: `market/${p}`, text }))];
const open = () => {
  const dom = new JSDOM(html, {
    runScripts: 'dangerously',
    beforeParse(w) {
      const boom = () => { throw new Error('forbidden'); };
      w.fetch = boom; w.XMLHttpRequest = boom; w.WebSocket = boom;
      for (const k of ['localStorage', 'sessionStorage', 'indexedDB']) Object.defineProperty(w, k, { get: boom, configurable: true });
    },
  });
  const { document } = dom.window;
  const pick = async (items) => {
    const input = document.querySelector('input');
    Object.defineProperty(input, 'files', { value: items.map((i) => ({ webkitRelativePath: i.path, name: i.path, text: async () => i.text })), configurable: true });
    input.dispatchEvent(new dom.window.Event('change'));
    await new Promise((r) => setTimeout(r, 40));
  };
  return { dom, document, pick, status: () => document.getElementById('status').textContent };
};

test('1 the built page runs its script: one directory input, a Clear button and the catalogue section', () => {
  const { document } = open();
  const input = document.querySelector('#catalogue input');
  assert.equal(document.querySelectorAll('#catalogue input').length, 1);
  assert.equal(input.type, 'file');
  assert.equal(input.hasAttribute('webkitdirectory'), true);
  assert.ok([...document.querySelectorAll('#catalogue button')].some((b) => b.textContent === 'Clear'));
});

test('2 the status starts with the ready sentence and the stub sentence is gone', () => {
  const { status } = open();
  assert.equal(status(), READY);
  assert.doesNotMatch(html, /No screens yet/);
});

test('3 picking a market shows a table and the loaded status', async () => {
  const { document, pick, status } = open();
  await pick(picked(market(['dm.core', 'ckd.core'])));
  assert.equal(document.querySelectorAll('#catalogue table').length, 1);
  assert.equal(document.querySelectorAll('#catalogue tbody tr').length, 2);
  assert.equal(status(), 'Shared library loaded: 2 entries. Nothing has been run.');
});

test('4 a changed byte shows the refusal box and the refused status, no table', async () => {
  const { document, pick, status } = open();
  const items = picked(market(['dm.core']));
  const i = items.findIndex((x) => x.path.endsWith('dm.core/0.1.0.json'));
  items[i] = { ...items[i], text: items[i].text.replace('Demonstration.', 'Demonstratiom.') };
  await pick(items);
  assert.ok(document.querySelector('#catalogue [role="alert"]'));
  assert.equal(document.querySelectorAll('table').length, 0);
  assert.equal(status(), 'Shared library refused. Nothing was loaded.');
});

test('5 Clear returns the status to ready and empties the view', async () => {
  const { document, pick, status } = open();
  await pick(picked(market(['dm.core'])));
  [...document.querySelectorAll('#catalogue button')].find((b) => b.textContent === 'Clear').click();
  assert.equal(status(), READY);
  assert.equal(document.querySelector('#catalogue [aria-live="polite"]').childNodes.length, 0);
});

test('6 the banner is still first and the page has one script and one style', () => {
  assert.match(html.slice(html.indexOf('<body>')), /^<body>\s*<p class="banner" role="note">Prototype\. Synthetic data only\. Not for clinical use\.<\/p>/);
  assert.equal((html.match(/<script/g) ?? []).length, 1);
  assert.equal((html.match(/<style>/g) ?? []).length, 1);
});

test('7 with network and storage APIs set to throw, pick and Clear still work', async () => {
  const { document, pick, status } = open();
  await pick(picked(market(['dm.core'])));
  assert.match(status(), /^Shared library loaded/);
  [...document.querySelectorAll('#catalogue button')].find((b) => b.textContent === 'Clear').click();
  assert.equal(status(), READY);
  const src = readFileSync(new URL('../src/studio-app.js', import.meta.url), 'utf8').split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
  assert.doesNotMatch(src, /innerHTML|outerHTML|insertAdjacentHTML|document\.write|localStorage|sessionStorage|indexedDB|fetch\(|Date\.now|new Date|Math\.random/);
});

test('8 index.html equals a fresh build', () => {
  assert.equal(html, buildApp());
});
