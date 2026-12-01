// Row F19b: the built page with the composition wired in, run in jsdom. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { element } from '../vendor/ccis/ccis-sdk-element.js';
import { emptyMarket, publishArtefact, indexText } from '../vendor/ccis/ccis-market.js';
import { emptyWorkspace, putArtefact, saveWorkspace } from '../src/workspace.js';
import { newPathwayForm, setText, pickElement, pathwayFromForm } from '../src/pathway-form.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const bind = (code) => ({ codeSystem: { id: 'local', version: '0.1.0' }, code, display: 'Glucose', mapping: { status: 'mapped' } });
const field = (key, extra = {}) => ({ key, label: `Label ${key}`, type: 'string', cardinality: { min: 0, max: 1 }, epistemic: ['absent'], sourceClasses: ['imported'], ...extra });
const mk = (id, key, owner, extra) => JSON.parse(JSON.stringify(element({
  manifest: { id, name: 'Demo', type: 'contextual-element', version: '0.1.0', publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft' },
  intent: { purpose: 'P.', setting: 'S.', population: 'Q.', exclusions: [], rationale: 'R.' },
  fields: [field(key, { concept: bind('glucose'), ...(owner ? { ownedBy: owner } : {}) }), ...(extra ? [field(extra)] : [])],
  provenance: { origin: 'O', basis: 'B' },
})));
const TEXT = { id: 'demo.path', name: 'Demo path', version: '0.1.0', publisherName: 'Synthetic', scope: 'Scope.', intendedUse: 'Use.' };
const GT = { id: 'demo.group', name: 'Demo group', version: '0.1.0', publisherName: 'Synthetic', purpose: 'P.', setting: 'S.', population: 'Q.', rationale: 'R.', origin: 'O', basis: 'B', pathwayId: 'demo.composed', pathwayName: 'Composed', pathwayVersion: '0.1.0', scope: 'Scope.', intendedUse: 'Use.' };
const market = (list) => { let m = emptyMarket(); for (const a of list) { const r = publishArtefact({ market: m, artefact: a }); assert.ok(r.ok, JSON.stringify(r)); m = r.market; } return m; };
const picked = (m) => [{ path: 'market/index.json', text: indexText(m) }, ...Object.entries(m.files).map(([p, text]) => ({ path: `market/${p}`, text }))];
const pw = (id, els) => { let f = newPathwayForm(); for (const [n, v] of Object.entries({ ...TEXT, id, name: id })) f = setText(f, n, v).form; for (const e of els) f = pickElement(f, e).form; const r = pathwayFromForm(f); assert.ok(r.ok, JSON.stringify(r)); return JSON.parse(JSON.stringify(r.artefact)); };
const E1 = mk('e.one', 'a'), E2 = mk('e.two', 'b', { element: 'e.one', key: 'a' }, 'd'), E3 = mk('e.three', 'c');
const READY = () => [E1, E2, pw('p.one', [E1]), pw('p.two', [E2])];
const TWO = () => [E1, E3, pw('p.one', [E1]), pw('p.two', [E3])];
const K = ['p.one@0.1.0', 'p.two@0.1.0'];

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
  const [c, e, k] = [inRoot('#composer'), inRoot('#editor'), inRoot('#composition')];
  const kbtn = (t) => k('button').find((b) => b.textContent === t);
  const cbtn = (t) => c('button').find((b) => b.textContent === t);
  const ebtn = (t) => e('button').find((b) => b.textContent === t);
  const kname = (n) => k('[data-name]').find((x) => x.getAttribute('data-name') === n);
  const kset = (n, v) => { const x = kname(n); x.value = v; fire(x); };
  const kfill = () => { for (const [n, v] of Object.entries(GT)) kset(n, v); };
  const kpick = (key) => { const s = k('select').find((x) => x.getAttribute('data-edit') === 'pick' && !x.hasAttribute('data-concept')); s.value = key; kbtn('Add pathway').click(); };
  const compose = (keys) => { kbtn('New composition').click(); kfill(); keys.forEach(kpick); kbtn('Compose').click(); };
  const cwhere = (w) => c('[data-where]').find((n) => n.getAttribute('data-where') === w);
  const cset = (w, v) => { const n = cwhere(w); n.value = v; fire(n); };
  const eset = (w, v) => { const n = e('[data-where]').find((x) => x.getAttribute('data-where') === w); n.value = v; fire(n); };
  const feed = async (input, items) => { Object.defineProperty(input, 'files', { value: items, configurable: true }); fire(input); await tick(); };
  const loadMarket = (list) => feed(q('#catalogue input')[0], picked(market(list)).map((i) => ({ webkitRelativePath: i.path, name: i.path, text: async () => i.text })));
  const fillTexts = () => { for (const [n, v] of Object.entries(TEXT)) cset(`text.${n}`, v); };
  const pickAdd = (id) => { const s = c('select').find((x) => x.getAttribute('data-edit') === 'pick'); s.value = id; fire(s); cbtn('Add element').click(); };
  const saveElement = () => {
    ebtn('New question set').click();
    for (const [n, v] of Object.entries({ id: 'demo.element', name: 'Demo', version: '0.1.0', publisherName: 'Synthetic', purpose: 'P.', setting: 'S.', population: 'Q.', rationale: 'R.', origin: 'O', basis: 'B' })) eset(`text.${n}`, v);
    eset('fields.0.key', 'demoKey'); eset('fields.0.label', 'Demo label');
    for (const [name, value] of [['epistemic', 'absent'], ['sourceClasses', 'clinician-entered']]) { const x = e('input[type="checkbox"]').find((y) => y.getAttribute('data-name') === name && y.value === value); x.checked = true; fire(x); }
    ebtn('Check and build').click();
    ebtn('Save to work file').click();
  };
  const status = () => document.getElementById('status').textContent;
  return { dom, document, q, c, e, k, feed, kbtn, kname, kset, kfill, kpick, compose, text: () => document.getElementById('composition').textContent, cbtn, ebtn, cwhere, cset, fillTexts, pickAdd, saveElement, loadMarket, status, calls };
};


test('1 the built page has the composition section with its three buttons', () => {
  const p = open();
  assert.ok(p.document.getElementById('composition'));
  for (const b of ['New composition', 'Compose', 'Save to work file']) assert.ok(p.kbtn(b), b);
});

test('2 a loaded market fills the Add list; two pathways compose to Ready and Built', async () => {
  const p = open();
  await p.loadMarket(READY());
  p.kbtn('New composition').click();
  const sel = p.k('select').find((x) => x.getAttribute('data-edit') === 'pick');
  assert.deepEqual([...sel.options].map((o) => o.value), K);
  p.compose(K);
  assert.ok(p.text().includes('Group: Ready') && p.text().includes('Pathway: Built'));
});

test('3 Save puts the group then the pathway in the workspace; Save work file reports the same count', async () => {
  const p = open();
  await p.loadMarket(READY());
  p.compose(K);
  p.kbtn('Save to work file').click();
  assert.ok(/Saved demo\.group@0\.1\.0 .*\(1 artefacts\)\..* Saved demo\.composed@0\.1\.0 .*\(2 artefacts\)/.test(p.status()), p.status());
  p.q('button').find((b) => b.textContent === 'Save work file').click();
  assert.ok(p.status().includes('2 artefacts'), p.status());
});

test('4 an element saved in the editor and a pathway saved in the composer are one shared workspace', () => {
  const p = open();
  p.saveElement();
  p.cbtn('New pathway').click();
  p.fillTexts();
  p.pickAdd('demo.element');
  p.cbtn('Build pathway').click();
  p.cbtn('Save to work file').click();
  p.kbtn('New composition').click();
  const sel = p.k('select').find((x) => x.getAttribute('data-edit') === 'pick');
  assert.deepEqual([...sel.options].map((o) => o.value), ['demo.path@0.1.0']);
});

test('5 a second-owner pair (one in a workspace file) is Blocked; Choose recomposes and Clear choice stays visible', async () => {
  const p = open();
  const ws = [E3, pw('p.two', [E3])].reduce((w, a) => putArtefact(w, a).workspace, emptyWorkspace());
  await p.feed(p.e('input[type="file"]')[0], [{ name: 'w.json', text: async () => saveWorkspace(ws) }]);
  await p.loadMarket([E1, pw('p.one', [E1])]);
  p.compose(K);
  assert.ok(p.text().includes('Group: Blocked'), p.text());
  const s = p.k('select').find((x) => x.hasAttribute('data-concept'));
  s.value = 'e.one\u0000a';
  p.kbtn('Choose').click();
  assert.ok(p.text().includes('Group: Not ready'));
  assert.ok(p.kbtn('Clear choice'));
});

test('6 an edit after Compose clears the results and Save says to compose first', async () => {
  const p = open();
  await p.loadMarket(READY());
  p.compose(K);
  p.kset('purpose', 'Changed.');
  assert.ok(!p.text().includes('Group: Ready'));
  p.kbtn('Save to work file').click();
  assert.equal(p.status(), 'Compose first.');
});

test('7 loading a catalogue refreshes the Add list while a composition is open', async () => {
  const p = open();
  p.kbtn('New composition').click();
  assert.equal(p.k('select').find((x) => x.getAttribute('data-edit') === 'pick').options.length, 0);
  await p.loadMarket(READY());
  assert.deepEqual([...p.k('select').find((x) => x.getAttribute('data-edit') === 'pick').options].map((o) => o.value), K);
});

test('8 hostile typed text creates no node and no storage or network call', async () => {
  const bad = '<img src=x onerror=1>';
  const p = open();
  await p.loadMarket(READY());
  p.kbtn('New composition').click();
  p.kfill();
  p.kset('name', bad);
  p.kset('pathwayName', bad);
  K.forEach(p.kpick);
  p.kbtn('Compose').click();
  assert.equal(p.document.querySelectorAll('img, b').length, 0);
  assert.equal(p.kname('name').value, bad);
});
