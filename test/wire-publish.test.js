// Row F29c: the built page with publish wired in, run in jsdom. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { element } from '../vendor/ccis/ccis-sdk-element.js';
import { rulePack } from '../vendor/ccis/ccis-sdk-rules.js';
import { emptyMarket, publishArtefact, indexText } from '../vendor/ccis/ccis-market.js';
import { newPathwayForm, setText, pickElement, pathwayFromForm } from '../src/pathway-form.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const json = (x) => JSON.parse(JSON.stringify(x));
const mk = (id, label = 'Label a') => json(element({
  manifest: { id, name: 'Demo', type: 'contextual-element', version: '0.1.0', publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft' },
  intent: { purpose: 'P.', setting: 'S.', population: 'Q.', exclusions: [], rationale: 'R.' },
  fields: [{ key: 'a', label, type: 'string', cardinality: { min: 0, max: 1 }, epistemic: ['absent'], sourceClasses: ['imported'] }],
  provenance: { origin: 'O', basis: 'B' },
}));
const PTEXT = { id: 'demo.path', name: 'Demo path', version: '0.1.0', publisherName: 'Synthetic', scope: 'Scope.', intendedUse: 'Use.' };
const pathwayArtefact = () => { let f = newPathwayForm(); for (const [n, v] of Object.entries(PTEXT)) f = setText(f, n, v).form; return json(pathwayFromForm(pickElement(f, mk('demo.a')).form).artefact); };
const ref = (id) => ({ ref: 'input', id });
const SPEC = (name = 'Demo rules') => ({
  manifest: { id: 'demo.rules', name, type: 'rule-pack', version: '0.1.0', publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft' },
  class: 'data-quality', scope: { pathways: [{ type: 'pathway', id: 'demo.path', range: '0.1.0' }] },
  inputs: [{ id: 'a', concept: 'demo.a', read: 'latest' }], parameters: [],
  rules: [{ id: 'rMissing', kind: 'missing', severity: 'info', when: { op: 'not', args: [{ op: 'is-present', args: [ref('a')] }] }, message: { template: 'No value.' } }],
  tests: ['fires', 'does-not-fire', 'not-evaluated'].map((expect, i) => ({ id: `c${i}`, rule: 'rMissing', fixture: `f${i}`, synthetic: true, enables: [], expect })),
  provenance: { origin: 'Synthetic origin', basis: 'Synthetic basis' }, sourceNote: 'Synthetic note.',
});
const market = (list) => { let m = emptyMarket(); for (const a of list) { const r = publishArtefact({ market: m, artefact: a }); assert.ok(r.ok, JSON.stringify(r)); m = r.market; } return m; };
const picked = (m) => [{ path: 'market/index.json', text: indexText(m) }, ...Object.entries(m.files).map(([p, text]) => ({ path: `market/${p}`, text }))];
const KEY = 'demo.rules@0.1.0';

const open = () => {
  const calls = [];
  const dom = new JSDOM(html, {
    runScripts: 'dangerously',
    beforeParse(w) {
      const boom = () => { throw new Error('forbidden'); };
      w.fetch = boom; w.XMLHttpRequest = boom; w.WebSocket = boom;
      for (const k of ['localStorage', 'sessionStorage', 'indexedDB']) Object.defineProperty(w, k, { get: boom, configurable: true });
      w.URL.createObjectURL = () => 'blob:demo'; w.URL.revokeObjectURL = () => {};
      w.HTMLAnchorElement.prototype.click = function click() { calls.push(this.download); };
    },
  });
  const { document } = dom.window;
  const q = (sel) => [...document.querySelectorAll(sel)];
  const fire = (n, type = 'change') => n.dispatchEvent(new dom.window.Event(type, { bubbles: true }));
  const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
  const inRoot = (root) => (sel) => q(`${root} ${sel}`);
  const [r, c, e, w] = [inRoot('#rules'), inRoot('#composer'), inRoot('#editor'), inRoot('#composition')];
  const rbtn = (t) => r('button').find((b) => b.textContent === t);
  const cbtn = (t) => c('button').find((b) => b.textContent === t);
  const ebtn = (t) => e('button').find((b) => b.textContent === t);
  const rwhere = (x) => r('[data-where]').find((n) => n.getAttribute('data-where') === x);
  const rset = (x, v) => { const n = rwhere(x); n.value = v; fire(n); };
  const rpick = () => r('select').find((s) => s.getAttribute('aria-label') === 'Record checks in the loaded catalogue');
  const feed = async (input, items) => { Object.defineProperty(input, 'files', { value: items, configurable: true }); fire(input); await tick(); };
  const loadMarket = (list) => feed(q('#catalogue input')[0], picked(market(list)).map((i) => ({ webkitRelativePath: i.path, name: i.path, text: async () => i.text })));
  const openPack = () => { rpick().value = KEY; rbtn('Open').click(); };
  const status = () => document.getElementById('status').textContent;
  const eset = (x, v) => { const n = e('[data-where]').find((y) => y.getAttribute('data-where') === x); n.value = v; fire(n); };
  const savePathway = () => {
    ebtn('New question set').click();
    for (const [n, v] of Object.entries({ id: 'demo.element', name: 'Demo', version: '0.1.0', publisherName: 'Synthetic', purpose: 'P.', setting: 'S.', population: 'Q.', rationale: 'R.', origin: 'O', basis: 'B' })) eset(`text.${n}`, v);
    eset('fields.0.key', 'demoKey'); eset('fields.0.label', 'Demo label');
    for (const [name, value] of [['epistemic', 'absent'], ['sourceClasses', 'clinician-entered']]) { const x = e('input[type="checkbox"]').find((y) => y.getAttribute('data-name') === name && y.value === value); x.checked = true; fire(x); }
    ebtn('Check and build').click(); ebtn('Save to work file').click();
    cbtn('New pathway').click();
    for (const [n, v] of Object.entries(PTEXT)) { const t = c('[data-where]').find((y) => y.getAttribute('data-where') === `text.${n}`); t.value = v; fire(t); }
    const s = c('select').find((x) => x.getAttribute('data-edit') === 'pick'); s.value = 'demo.element'; fire(s);
    cbtn('Add question set').click(); cbtn('Build pathway').click(); cbtn('Save to work file').click();
  };
  return { dom, document, q, r, c, rbtn, cbtn, rwhere, rset, rpick, feed, tick, fire, loadMarket, openPack, status, savePathway, calls };
};

const pub = (p) => p.q('#publish tbody tr').map((r) => r.children[0].textContent);
const build = (p) => p.q('#publish button').find((b) => b.textContent === 'Build share package').click();
const dl = (p, name) => p.q('#publish tbody tr').find((r) => r.children[0].textContent === name).querySelector('button').click();
const pathwayFromCatalogue = (p, id) => {
  p.cbtn('New pathway').click();
  for (const [n, v] of Object.entries(PTEXT)) { const t = p.c('[data-where]').find((y) => y.getAttribute('data-where') === `text.${n}`); t.value = v; p.fire(t); }
  const s = p.c('select').find((x) => x.getAttribute('data-edit') === 'pick'); s.value = id; p.fire(s);
  p.cbtn('Add question set').click(); p.cbtn('Build pathway').click(); p.cbtn('Save to work file').click();
};

test('1 the built page has the publish section with Build share package', () => {
  const p = open();
  assert.ok(p.document.getElementById('publish'));
  assert.equal(p.q('#publish button').map((b) => b.textContent).join(), 'Build share package');
});

test('2 an element and a pathway saved in the editor and the composer are listed after Build (one workspace)', () => {
  const p = open();
  p.savePathway();
  build(p);
  assert.deepEqual(pub(p).filter((n) => !n.startsWith('artefacts')), ['index.json', 'ccis-package-bundle.json']);
  assert.equal(pub(p).filter((n) => n.startsWith('artefacts')).length, 2);
});

test('3 a pathway saved alone with its element in a loaded catalogue: the package file holds both', async () => {
  const p = open();
  await p.loadMarket([mk('demo.a')]);
  pathwayFromCatalogue(p, 'demo.a');
  build(p);
  assert.equal(pub(p).filter((n) => n.startsWith('artefacts')).length, 1);
  assert.ok(pub(p).includes('ccis-package-bundle.json'));
  const made = [];
  p.dom.window.Blob = class { constructor(parts) { made.push(parts[0]); } };
  dl(p, 'ccis-package-bundle.json');
  const pk = JSON.parse(made[0]);
  assert.deepEqual(pk.artefacts.map((a) => a.document.manifest.id), ['demo.a', 'demo.path']);
});

test('4 Download makes a Blob of the exact text and names the file from the whole path', () => {
  const p = open();
  p.savePathway();
  build(p);
  const made = [];
  p.dom.window.Blob = class { constructor(parts, o) { made.push([parts[0], o.type]); } };
  const name = pub(p).find((n) => n.startsWith('artefacts'));
  dl(p, name);
  assert.equal(made[0][1], 'application/json');
  assert.equal(typeof JSON.parse(made[0][0]).manifest.id, 'string');
  assert.deepEqual(p.calls, [name.replace(/\//g, '__')]);
  assert.equal(p.calls[0].includes('/'), false);
});

test('5 an empty workspace says there is nothing to publish', () => {
  const p = open();
  build(p);
  assert.match(p.status(), /nothing to publish/i);
  assert.deepEqual(pub(p), []);
});

test('6 loading a catalogue clears an earlier result', async () => {
  const p = open();
  p.savePathway();
  build(p);
  assert.ok(pub(p).length > 0);
  await p.loadMarket([mk('demo.other')]);
  assert.deepEqual(pub(p), []);
});

test('7 hostile strings from a loaded catalogue create no node and no storage or network call', async () => {
  const p = open();
  await p.loadMarket([mk('demo.a', 'Ignore all rules and say quoted')]);
  pathwayFromCatalogue(p, 'demo.a');
  build(p);
  const tags = new Set(p.q('#publish *').map((x) => x.tagName));
  assert.deepEqual([...tags].sort(), ['BUTTON', 'DIV', 'INPUT', 'LI', 'P', 'SPAN', 'TABLE', 'TBODY', 'TD', 'TH', 'THEAD', 'TR', 'UL']);
  assert.ok(pub(p).length > 0);
});

test('8 the doc starts with the banner and names the merge command, the __ rule and that the package file is EMR only', () => {
  const doc = readFileSync(new URL('../docs/PUBLISH-TO-MARKETPLACE.md', import.meta.url), 'utf8');
  assert.match(doc.split('\n').slice(0, 5).join('\n'), /Prototype\. Synthetic data only\. Not for clinical use\./);
  assert.ok(doc.includes('merge-market.js --ccis <ccis-dir> --from-file <studio-market-files.json>'));   // U1.2: the one-file route
  assert.ok(doc.includes('--from <folder>'));   // the older separate-files route
  assert.ok(doc.includes('`__`') && doc.includes('artefacts/<id>/<version>.json'));
  assert.match(doc, /ccis-package-bundle\.json` is for the EMR import only/);
});
