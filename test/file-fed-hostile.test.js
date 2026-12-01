// Row F31: hostile files through the built page, the whole page checked after each step. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { element } from '../vendor/ccis/ccis-sdk-element.js';
import { emptyMarket, publishArtefact, indexText } from '../vendor/ccis/ccis-market.js';
import { emptyWorkspace, putArtefact, saveWorkspace, FORMAT, MAX_FILE_CHARS } from '../src/workspace.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const IMG = '<img src=x onerror=alert(1)>';
const ODD = '{{CSP}} $& __proto__ \u202e';
const mk = (id, purpose = 'Demonstration.', label = 'Demo label') => JSON.parse(JSON.stringify(element({
  manifest: { id, name: 'Demo element', type: 'contextual-element', version: '0.1.0', publisher: { name: 'Synthetic test publisher' }, standard: { version: '0.1.0' }, status: 'draft' },
  intent: { purpose, setting: 'Any.', population: 'Synthetic.', exclusions: [], rationale: 'Demonstration only.' },
  fields: [{ key: 'demoKey', label, type: 'string', cardinality: { min: 0, max: 1 }, epistemic: ['absent'], sourceClasses: ['clinician-entered'] }],
  provenance: { origin: 'Demonstration', basis: 'None' },
})));
const market = (artefacts) => { let m = emptyMarket(); for (const a of artefacts) { const r = publishArtefact({ market: m, artefact: a }); assert.ok(r.ok, JSON.stringify(r)); m = r.market; } return m; };
const picked = (m) => [{ path: 'market/index.json', text: indexText(m) }, ...Object.entries(m.files).map(([p, text]) => ({ path: `market/${p}`, text }))];
const wsText = (artefacts) => { let ws = emptyWorkspace(); for (const a of artefacts) { const r = putArtefact(ws, a); assert.ok(r.ok, JSON.stringify(r)); ws = r.workspace; } return saveWorkspace(ws); };

const open = () => {
  const dom = new JSDOM(html, {
    runScripts: 'dangerously',
    beforeParse(w) {
      const boom = () => { throw new Error('forbidden'); };
      w.fetch = boom; w.XMLHttpRequest = boom; w.WebSocket = boom;
      for (const k of ['localStorage', 'sessionStorage', 'indexedDB']) Object.defineProperty(w, k, { get: boom, configurable: true });
      w.URL.createObjectURL = () => 'blob:stub';
      w.URL.revokeObjectURL = () => {};
      w.HTMLAnchorElement.prototype.click = () => {};
    },
  });
  const { document } = dom.window;
  const q = (sel) => [...document.querySelectorAll(sel)];
  const fire = (n, type = 'change') => n.dispatchEvent(new dom.window.Event(type, { bubbles: true }));
  const btn = (re) => q('button').find((b) => re.test(b.textContent));
  const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
  const feed = async (input, items) => {
    Object.defineProperty(input, 'files', { value: items.map((i) => ({ webkitRelativePath: i.path, name: i.path, text: async () => i.text })), configurable: true });
    fire(input);
    await tick();
  };
  const pick = (items) => feed(document.querySelector('#catalogue input'), items);
  const giveWs = (text, name = 'w.json') => feed(q('input[aria-label="Open work file"]')[0], [{ path: name, text }]);
  const status = () => document.getElementById('status').textContent;
  // The whole page: no markup from a file, and only the one build script.
  const pageClean = () => {
    assert.equal(q('img, iframe, object, embed, [onerror], [onclick]').length, 0);
    assert.equal(q('script').length, 1);
  };
  return { document, q, fire, btn, tick, pick, giveWs, status, pageClean };
};

const NOT_CHANGED = ' The work file was not changed.';
const refusedText = (p) => p.document.querySelector('#catalogue .refusal').textContent;

test('1 a hostile file path in a picked folder is text only', async () => {
  const p = open();
  await p.pick([...picked(market([mk('dm.core')])), { path: `market/${IMG}.json`, text: '{}' }]);
  assert.equal(p.status(), 'Shared library refused. Nothing was loaded.');
  assert.match(refusedText(p), /The shared library was refused\./);
  assert.match(refusedText(p), /Code: M-011/);
  p.pageClean();
});

test('2 an artefact file changed to carry markup is refused and shown as text only', async () => {
  const p = open();
  const items = picked(market([mk('dm.core')]));
  const row = items.find((i) => /dm\.core/.test(i.path) && i.path !== 'market/index.json');
  row.text = row.text.replace('Demonstration.', IMG);
  assert.ok(row.text.includes(IMG));
  await p.pick(items);
  assert.equal(p.status(), 'Shared library refused. Nothing was loaded.');
  assert.equal(p.q('#catalogue .refusal').length, 1);
  assert.ok(!refusedText(p).includes('onerror'));
  p.pageClean();
});

test('3 odd text in an accepted market opens in the editor as plain values and still builds', async () => {
  const p = open();
  await p.pick(picked(market([mk('dm.core', ODD, ODD)])));
  const sel = p.q('select[aria-label="Question set in the loaded catalogue"]')[0];
  const opt = [...sel.options].find((o) => o.value !== '');
  assert.ok(opt, 'the catalogue lists the element');
  sel.value = opt.value;
  p.fire(sel);
  p.btn(/^Open$/).click();
  assert.equal(p.q('[data-where="text.purpose"]')[0].value, ODD);
  assert.equal(p.q('[data-where="fields.0.label"]')[0].value, ODD);
  p.btn(/^Check/).click();
  assert.equal(p.status(), 'Built the question set. It has not been checked against the CCIS layers yet.');
  p.pageClean();
});

test('4 a workspace file with markup in artefact text opens and the page stays clean', async () => {
  const p = open();
  await p.giveWs(wsText([mk('dm.core', IMG, IMG)]));
  assert.equal(p.status(), 'Opened a work file with 1 items.');
  p.pageClean();
});

test('5 after such a workspace, Build share package shows text only', async () => {
  const p = open();
  await p.giveWs(wsText([mk('dm.core', IMG, IMG)]));
  p.btn(/^Build share package$/).click();
  await p.tick();
  const text = p.document.querySelector('#publish').textContent;
  assert.match(text, /no share package was made/);
  assert.match(text, /dm\.core@0\.1\.0: refused/);
  assert.match(text, /Code: M-005/);
  assert.ok(!text.includes('<img'));
  p.pageClean();
});

test('6 a workspace with a bad artefact id is refused with a fixed sentence and the earlier workspace is kept', async () => {
  const p = open();
  await p.giveWs(wsText([mk('dm.core')]));
  const bad = JSON.parse(wsText([mk('dm.core')]));
  bad.artefacts[0].artefact.manifest.id = 'Bad Id <script>';
  bad.artefacts[0].key = 'Bad Id <script>@0.1.0';
  await p.giveWs(JSON.stringify(bad), `${IMG}.json`);
  assert.equal(p.status(), `An item has a wrong or missing member.${NOT_CHANGED}`);
  p.pageClean();
  p.btn(/^Build share package$/).click();
  await p.tick();
  const text = p.document.querySelector('#publish').textContent;
  assert.match(text, /The share package is ready/);
  assert.ok(!text.includes('Bad Id'));
});

test('7 not JSON, too large and a markup format are each refused with a fixed sentence', async () => {
  const p = open();
  const good = JSON.parse(wsText([mk('dm.core')]));
  for (const [text, sentence] of [
    [IMG, 'The text is not a work file.'],
    ['x'.repeat(MAX_FILE_CHARS + 1), 'The work file is too large.'],
    [JSON.stringify({ ...good, format: IMG }), 'The work file has a format this version does not read.'],
    [JSON.stringify({ ...good, format: FORMAT, artefacts: IMG }), 'The text is not a work file.'],
  ]) {
    await p.giveWs(text);
    assert.equal(p.status(), `${sentence}${NOT_CHANGED}`);
    p.pageClean();
  }
});
