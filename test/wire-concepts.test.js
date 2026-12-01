// Row F11b: the built page with the concept picker wired into the element editor, run in jsdom. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { element } from '../vendor/ccis/ccis-sdk-element.js';
import { emptyMarket, publishArtefact, indexText } from '../vendor/ccis/ccis-market.js';
import { buildApp } from '../scripts/build-app.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const BINDING = { codeSystem: { id: 'local', version: '0.1.0' }, code: 'glucose', mapping: { status: 'mapped' } };
const pkgText = () => JSON.stringify({
  manifest: { id: 'demo.local-terms', name: 'Demo terms', type: 'terminology-package', version: '0.1.0', publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft' },
  codeSystem: { id: 'local', version: '0.1.0' },
  concepts: [{ key: 'glucose', display: 'Glucose', category: 'test' }, { key: 'creatinine', display: 'Creatinine', category: 'test' }],
  provenance: { origin: 'Synthetic', basis: 'Demo' },
});
const mk = (id, version, status, concept) => {
  const a = JSON.parse(JSON.stringify(element({
    manifest: { id, name: 'Demo', type: 'contextual-element', version, publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft' },
    intent: { purpose: 'P.', setting: 'S.', population: 'Q.', exclusions: [], rationale: 'R.' },
    fields: [{ key: 'demoKey', label: 'Demo label', type: 'string', cardinality: { min: 0, max: 1 }, epistemic: ['absent'], sourceClasses: ['imported'], ...(concept ? { concept } : {}) }],
    provenance: { origin: 'O', basis: 'B' },
  })));
  a.manifest.status = status;
  return a;
};
const market = () => { let m = emptyMarket(); for (const a of [mk('dm.core', '0.1.0', 'draft', BINDING), mk('dm.core', '0.2.0', 'deprecated', BINDING)]) { const r = publishArtefact({ market: m, artefact: a }); assert.ok(r.ok, JSON.stringify(r)); m = r.market; } return m; };
const picked = (m) => [{ path: 'market/index.json', text: indexText(m) }, ...Object.entries(m.files).map(([p, text]) => ({ path: `market/${p}`, text }))];
const open = () => {
  const downloads = [];
  const dom = new JSDOM(html, {
    runScripts: 'dangerously',
    beforeParse(w) {
      const boom = () => { throw new Error('forbidden'); };
      w.fetch = boom; w.XMLHttpRequest = boom; w.WebSocket = boom;
      for (const k of ['localStorage', 'sessionStorage', 'indexedDB']) Object.defineProperty(w, k, { get: boom, configurable: true });
      w.URL.createObjectURL = (blob) => { downloads.push({ blob }); return 'blob:stub'; };
      w.URL.revokeObjectURL = () => {};
      w.HTMLAnchorElement.prototype.click = function click() { downloads[downloads.length - 1].name = this.download; };
    },
  });
  const { document } = dom.window;
  const q = (sel) => [...document.querySelectorAll(sel)];
  const fire = (n, type = 'change') => n.dispatchEvent(new dom.window.Event(type, { bubbles: true }));
  const btn = (t) => q('button').find((b) => b.textContent === t);
  const where = (w) => q('[data-where]').find((c) => c.getAttribute('data-where') === w);
  const set = (w, v) => { const c = where(w); c.value = v; fire(c); };
  const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
  const fill = () => {
    for (const [n, v] of Object.entries({ id: 'demo.element', name: 'Demo', version: '0.1.0', publisherName: 'Synthetic', purpose: 'P.', setting: 'S.', population: 'Q.', rationale: 'R.', origin: 'O', basis: 'B' })) set(`text.${n}`, v);
    set('fields.0.key', 'demoKey'); set('fields.0.label', 'Demo label');
    for (const [name, value] of [['epistemic', 'absent'], ['sourceClasses', 'clinician-entered']]) { const c = q('input[type="checkbox"]').find((x) => x.getAttribute('data-name') === name && x.value === value); c.checked = true; fire(c); }
  };
  const aria = (label) => q('select, input').find((n) => n.getAttribute('aria-label') === label);
  const feed = async (input, items) => { Object.defineProperty(input, 'files', { value: items, configurable: true }); fire(input); await tick(); };
  const loadPackage = () => feed(aria('Clinical item package file'), [{ text: async () => pkgText() }]);
  const loadMarket = () => feed(q('#catalogue input')[0], picked(market()).map((i) => ({ webkitRelativePath: i.path, name: i.path, text: async () => i.text })));
  const choose = (sel, value) => { sel.value = value; fire(sel); };
  return { dom, document, q, fire, btn, set, fill, tick, aria, loadPackage, loadMarket, choose, downloads, status: () => document.getElementById('status').textContent };
};

test('1 the page has the field select and the clinical item package input', () => {
  const { aria } = open();
  assert.ok(aria('Field for the clinical item'));
  assert.ok(aria('Clinical item package file'));
  assert.ok(aria('Clinical item'));
});

test('2 a pick with no element says to start or open one', async () => {
  const p = open();
  await p.loadPackage();
  p.choose(p.aria('Clinical item'), 'glucose');
  assert.equal(p.status(), 'Start or open a question set first.');
});

test('3 New, load a package, pick: built field carries the binding in the saved workspace file', async () => {
  const p = open();
  p.btn('New question set').click();
  p.fill();
  await p.loadPackage();
  p.choose(p.aria('Clinical item'), 'glucose');
  assert.equal(p.status(), 'Set clinical item Glucose (glucose) on field 1.');
  p.btn('Check and build').click();
  p.btn('Save to work file').click();
  assert.match(p.status(), /^Saved demo\.element@0\.1\.0 /);
  p.btn('Save work file').click();
  const file = JSON.parse(await p.downloads[0].blob.text());
  assert.deepEqual(file.artefacts[0].artefact.fields[0].concept, BINDING);
});

test('4 a pick after a build clears the build', async () => {
  const p = open();
  p.btn('New question set').click();
  p.fill();
  await p.loadPackage();
  p.btn('Check and build').click();
  p.choose(p.aria('Clinical item'), 'creatinine');
  p.btn('Save to work file').click();
  assert.equal(p.status(), 'Build the question set first.');
});

test('5 Add field gives two entries; a pick on field 2 leaves field 1 without a concept', async () => {
  const p = open();
  p.btn('New question set').click();
  await p.loadPackage();
  p.btn('Add field').click();
  const fieldSel = p.aria('Field for the clinical item');
  assert.equal(fieldSel.querySelectorAll('option').length, 2);
  p.choose(fieldSel, '1');
  p.choose(p.aria('Clinical item'), 'glucose');
  assert.equal(p.status(), 'Set clinical item Glucose (glucose) on field 2.');
  p.choose(fieldSel, '0');
  assert.equal(p.aria('Clinical item').value, '');
  p.choose(fieldSel, '1');
  assert.equal(p.aria('Clinical item').value, 'glucose');
});

test('6 Open from the catalogue shows an existing concept selected', async () => {
  const p = open();
  await p.loadPackage();
  await p.loadMarket();
  const pick = p.q('#editor select').find((s) => s.getAttribute('aria-label') === 'Question set in the loaded catalogue');
  pick.value = 'dm.core@0.1.0';
  p.btn('Open').click();
  assert.equal(p.aria('Clinical item').value, 'glucose');
});

test('7 a non-draft element refuses the pick and keeps its concept', async () => {
  const p = open();
  await p.loadPackage();
  await p.loadMarket();
  const pick = p.q('#editor select').find((s) => s.getAttribute('aria-label') === 'Question set in the loaded catalogue');
  pick.value = 'dm.core@0.2.0';
  p.btn('Open').click();
  p.choose(p.aria('Clinical item'), 'creatinine');
  assert.equal(p.status(), 'Only a draft can be edited.');
  assert.equal(p.aria('Clinical item').value, 'glucose');
});

test('8 index.html equals a fresh build', () => {
  assert.equal(buildApp(), html);
});
