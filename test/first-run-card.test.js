// Row U3.3a: the first-run card on the Studio catalogue screen. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { mountCatalogueView, FIRST_RUN } from '../src/catalogue-view.js';
import { loadCatalogue } from '../src/catalogue.js';
import { libraryItems, SAMPLE_LABEL } from '../src/sample.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const unit = (sample) => {
  const dom = new JSDOM('<!doctype html><body><div id="r"></div></body>');
  const { document } = dom.window;
  const states = [];
  mountCatalogueView({ document, root: document.getElementById('r'), onState: (s) => states.push(s), sample });
  const card = () => document.querySelector('.first-run');
  const go = () => [...document.querySelectorAll('button')].find((b) => b.textContent === 'Load the built-in sample');
  const wait = () => new Promise((r) => setTimeout(r, 30));
  return { dom, document, states, card, go, wait };
};
const real = () => ({ label: SAMPLE_LABEL, items: libraryItems });

test('1 the card shows one sentence, the sample label and one button before anything is loaded', () => {
  const { card, go } = unit(real());
  assert.equal(card().hidden, false);
  assert.ok(card().textContent.includes(FIRST_RUN));
  assert.ok(card().textContent.includes('Sample data, synthetic'));
  assert.ok(go());
  assert.equal(card().querySelectorAll('button').length, 1);
});

test('2 the button loads the sample through the real loader and the card goes away', async () => {
  const { card, go, wait, states, document } = unit(real());
  go().click(); await wait();
  const want = loadCatalogue(libraryItems());
  assert.ok(want.ok);
  const last = states.at(-1);
  assert.equal(last.loaded, true);
  assert.equal(last.entries, want.catalogue.rows.length);
  assert.equal(card().hidden, true);
  assert.ok(document.querySelectorAll('table').length > 0);
});

test('3 onLoaded runs for the sample button only, after a good load, and a failing onLoaded does not undo the load', async () => {
  let n = 0;
  const a = unit({ ...real(), onLoaded: () => { n += 1; } });
  a.go().click(); await a.wait();
  assert.equal(n, 1);
  const b = unit({ ...real(), onLoaded: () => { throw new Error('x'); } });
  b.go().click(); await b.wait();
  assert.equal(b.states.at(-1).loaded, true);
  let m = 0;
  const c = unit({ label: 'x', items: () => [{ path: 'market/index.json', text: '{' }], onLoaded: () => { m += 1; } });
  c.go().click(); await c.wait();
  assert.equal(m, 0);
  assert.equal(c.states.at(-1).refused, true);
  assert.equal(c.card().hidden, false);
});

test('4 Clear brings the card back', async () => {
  const { card, go, wait, document } = unit(real());
  go().click(); await wait();
  [...document.querySelectorAll('button')].find((b) => b.textContent === 'Clear').click();
  assert.equal(card().hidden, false);
});

test('5 a hostile label is shown as text only: no element, no handler', () => {
  const evil = '<img src=x onerror=alert(1)><script>alert(2)</script>';
  const { card } = unit({ label: evil, items: libraryItems });
  assert.equal(card().querySelectorAll('img, script').length, 0);
  assert.ok(card().textContent.includes('<img src=x'));
});

test('6 without a sample the card is hidden and nothing else changes', () => {
  const { card, go } = unit(null);
  assert.equal(card().hidden, true);
  assert.equal(go(), undefined);
});

test('7 on the built page the button loads the sample with no network or storage, and the sample work file (12 items) is loaded too', async () => {
  const dom = new JSDOM(html, { runScripts: 'dangerously', beforeParse(w) {
    const boom = () => { throw new Error('forbidden'); };
    w.fetch = boom; w.XMLHttpRequest = boom; w.WebSocket = boom;
    for (const k of ['localStorage', 'sessionStorage', 'indexedDB']) Object.defineProperty(w, k, { get: boom, configurable: true });
  } });
  const { document } = dom.window;
  const go = [...document.querySelectorAll('#catalogue button')].find((b) => b.textContent === 'Load the built-in sample');
  assert.ok(go);
  go.click(); await new Promise((r) => setTimeout(r, 80));
  assert.match(document.getElementById('status').textContent, /^Shared library loaded: \d+ entries\. Nothing has been run\.$/);
  assert.equal(document.querySelector('#catalogue .first-run').hidden, true);
  // The sample work file arrived too: building a share package reads the work file and says how many items it holds.
  const build = [...document.querySelectorAll('button')].find((b) => b.textContent === 'Build share package');
  build.click(); await new Promise((r) => setTimeout(r, 120));
  assert.match(document.getElementById('status').textContent, /Built from 12 work file items\./);
});
