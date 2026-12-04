// Row F6: the catalogue view in jsdom (not wired). Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { element } from '../vendor/ccis/ccis-sdk-element.js';
import { emptyMarket, publishArtefact, indexText } from '../vendor/ccis/ccis-market.js';
import { loadCatalogue } from '../src/catalogue.js';
import { renderCatalogue, renderRefusal, mountCatalogueView, READY, NOTICE } from '../src/catalogue-view.js';

const mk = (id, version = '0.1.0', status = 'draft') => {
  const a = JSON.parse(JSON.stringify(element({
    manifest: { id, name: 'Demo element', type: 'contextual-element', version, publisher: { name: 'Synthetic test publisher' }, standard: { version: '0.1.0' }, status: 'draft' },
    intent: { purpose: 'Demonstration.', setting: 'Any.', population: 'Synthetic.', exclusions: [], rationale: 'Demonstration only.' },
    fields: [{ key: 'demoKey', label: 'Demo label', type: 'string', cardinality: { min: 0, max: 1 }, epistemic: ['absent'], sourceClasses: ['clinician-entered'] }],
    provenance: { origin: 'Demonstration', basis: 'None' },
  })));
  a.manifest.status = status;
  return a;
};
const market = (list) => { let m = emptyMarket(); for (const a of list) { const r = publishArtefact({ market: m, artefact: a }); assert.ok(r.ok, JSON.stringify(r)); m = r.market; } return m; };
const picked = (m) => [{ path: 'market/index.json', text: indexText(m) }, ...Object.entries(m.files).map(([p, text]) => ({ path: `market/${p}`, text }))];
const SET = [mk('dm.core', '0.1.0'), mk('dm.core', '0.2.0', 'deprecated'), mk('ckd.core')];
const fileOf = (path, text, delay = 0) => ({ webkitRelativePath: path, name: path, text: () => new Promise((r) => setTimeout(() => r(text), delay)) });
const setup = () => {
  const dom = new JSDOM('<!doctype html><body><div id="r"></div></body>');
  const { document } = dom.window;
  const states = [];
  mountCatalogueView({ document, root: document.getElementById('r'), onState: (s) => states.push(s) });
  const input = document.querySelector('input');
  const pick = async (items, delay = 0) => {
    const before = states.length;
    Object.defineProperty(input, 'files', { value: items.map((i) => fileOf(i.path, i.text, delay)), configurable: true });
    input.dispatchEvent(new dom.window.Event('change'));
    for (let i = 0; i < 300 && states.length === before; i += 1) await new Promise((r) => setTimeout(r, 10)); // slow machines: wait for the state, not a fixed time
    await new Promise((r) => setTimeout(r, 10));
  };
  return { dom, document, states, input, pick };
};

test('1 mount creates the directory input, Clear and an empty live region', () => {
  const { document } = setup();
  const input = document.querySelector('input');
  assert.equal(input.type, 'file');
  assert.equal(input.multiple, true);
  assert.equal(input.hasAttribute('webkitdirectory'), true);
  assert.ok(input.getAttribute('aria-label'));
  assert.equal([...document.querySelectorAll('button')].filter((b) => b.textContent === 'Clear').length, 1);
  assert.equal(document.querySelector('[aria-live="polite"]').childNodes.length, 0);
});

test('2 picking a market renders one table per type and reports loaded with the entry count', async () => {
  const { document, states, pick } = setup();
  await pick(picked(market(SET)));
  assert.equal(document.querySelectorAll('table').length, 1);
  assert.equal(document.querySelectorAll('h3')[0].textContent, 'question set (contextual-element)');
  assert.equal(document.querySelectorAll('tbody tr').length, 3);
  assert.ok(document.body.textContent.includes(NOTICE));
  const s = states.at(-1);
  assert.equal(s.loaded, true);
  assert.equal(s.entries, 3);
  assert.ok(s.catalogue);
});

test('3 a changed byte shows the refusal box and no table', async () => {
  const { document, states, pick } = setup();
  const items = picked(market(SET));
  const i = items.findIndex((x) => x.path.endsWith('ckd.core/0.1.0.json'));
  items[i] = { ...items[i], text: items[i].text.replace('Demonstration.', 'Demonstratiom.') };
  await pick(items);
  const box = document.querySelector('[role="alert"]');
  assert.ok(box);
  assert.match(box.textContent, /The shared library was refused\./);
  assert.match(box.textContent, /Code: M-/);
  assert.ok(box.querySelector('details') && box.querySelector('details').open === false);
  assert.ok(box.textContent.includes('Nothing was loaded.'));
  assert.equal(document.querySelectorAll('table').length, 0);
  assert.deepEqual([states.at(-1).loaded, states.at(-1).refused, states.at(-1).catalogue], [false, true, undefined]);
});

test('4 hostile strings in row fields appear as text only', () => {
  const { document } = new JSDOM('<!doctype html><body></body>').window;
  const bad = '<img src=x onerror=alert(1)> <script>x</script>';
  const row = { id: bad, type: 'contextual-element', version: bad, status: bad, checksumShort: bad, validationSummary: bad, warningCount: 0, deprecated: false, key: 'k' };
  const node = renderCatalogue(document, { rows: [row] });
  document.body.append(node, renderRefusal(document, { id: bad, sentence: bad, detail: [bad] }));
  assert.equal(document.querySelectorAll('img, script').length, 0);
  assert.equal(document.querySelectorAll('[onerror]').length, 0);
  assert.ok(document.querySelector('td').textContent === bad);
  assert.equal(document.querySelectorAll('td, th, li').length, 6 + 6); // the refusal detail is now a line inside Details, not a list item
});

test('5 a second pick replaces the first and a slow first reply is dropped', async () => {
  const { document, states, pick, input, dom } = setup();
  const one = picked(market([mk('slow.one')]));
  const two = picked(market(SET));
  Object.defineProperty(input, 'files', { value: one.map((i) => fileOf(i.path, i.text, 80)), configurable: true });
  input.dispatchEvent(new dom.window.Event('change'));
  await pick(two);
  await new Promise((r) => setTimeout(r, 150));
  assert.equal(document.querySelectorAll('tbody tr').length, 3);
  assert.equal(states.filter((s) => s.loaded).length, 1);
});

test('6 Clear empties the view and reports not loaded', async () => {
  const { document, states, pick } = setup();
  await pick(picked(market(SET)));
  [...document.querySelectorAll('button')].find((b) => b.textContent === 'Clear').click();
  assert.equal(document.querySelector('[aria-live="polite"]').childNodes.length, 0);
  assert.deepEqual([states.at(-1).loaded, states.at(-1).entries, states.at(-1).message], [false, 0, READY]);
});

test('7 a deprecated row shows a Deprecated badge with icon and word', async () => {
  const { document, pick } = setup();
  await pick(picked(market(SET)));
  const cells = [...document.querySelectorAll('td')].map((c) => c.textContent);
  assert.ok(cells.some((c) => /Deprecated/.test(c)));
});

test('8 the source has no inline handler, innerHTML, storage, clock, network or randomness', () => {
  const src = readFileSync(new URL('../src/catalogue-view.js', import.meta.url), 'utf8').split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
  for (const re of [/\sonclick|\sonerror|\.on[a-z]+\s*=/, /innerHTML|outerHTML|insertAdjacentHTML|document\.write/, /localStorage|sessionStorage|indexedDB|document\.cookie/, /Date\.now|new Date|performance\.now/, /fetch\(|XMLHttpRequest|WebSocket/, /Math\.random|crypto\.getRandomValues/]) assert.doesNotMatch(src, re);
});

test('9 the status cell is a badge with icon, word and style class; the stored status is its tooltip (row U3.4a2)', async () => {
  const { document, pick } = setup();
  await pick(picked(market(SET)));
  const badges = [...document.querySelectorAll('td span.badge')];
  assert.equal(badges.length, 3);
  assert.ok(badges.every((b) => /^\S+ \S+/.test(b.textContent) && b.title.length > 0));
  assert.ok(badges.some((b) => b.className === 'badge badge-warn' && /Deprecated/.test(b.textContent)));
  assert.ok(badges.some((b) => b.className === 'badge badge-info' && b.title === 'draft'));
});
