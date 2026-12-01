// Row F16c: the built page with the pathway composer wired in, run in jsdom. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { element } from '../vendor/ccis/ccis-sdk-element.js';
import { emptyMarket, publishArtefact, indexText } from '../vendor/ccis/ccis-market.js';
import { newPathwayForm, setText, pickElement, pathwayFromForm } from '../src/pathway-form.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const mk = (id) => JSON.parse(JSON.stringify(element({
  manifest: { id, name: 'Demo', type: 'contextual-element', version: '0.1.0', publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft' },
  intent: { purpose: 'P.', setting: 'S.', population: 'Q.', exclusions: [], rationale: 'R.' },
  fields: [{ key: 'a', label: 'Label a', type: 'string', cardinality: { min: 0, max: 1 }, epistemic: ['absent'], sourceClasses: ['imported'] }],
  provenance: { origin: 'O', basis: 'B' },
})));
const TEXT = { id: 'demo.path', name: 'Demo path', version: '0.1.0', publisherName: 'Synthetic', scope: 'Scope.', intendedUse: 'Use.' };
const market = (list) => { let m = emptyMarket(); for (const a of list) { const r = publishArtefact({ market: m, artefact: a }); assert.ok(r.ok, JSON.stringify(r)); m = r.market; } return m; };
const picked = (m) => [{ path: 'market/index.json', text: indexText(m) }, ...Object.entries(m.files).map(([p, text]) => ({ path: `market/${p}`, text }))];
const pathwayOf = (ids) => { let f = newPathwayForm(); for (const [n, v] of Object.entries(TEXT)) f = setText(f, n, v).form; for (const id of ids) f = pickElement(f, mk(id)).form; return JSON.parse(JSON.stringify(pathwayFromForm(f).artefact)); };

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
  const [c, e] = [inRoot('#composer'), inRoot('#editor')];
  const cbtn = (t) => c('button').find((b) => b.textContent === t);
  const ebtn = (t) => e('button').find((b) => b.textContent === t);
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
  return { dom, document, q, c, e, cbtn, ebtn, cwhere, cset, fillTexts, pickAdd, saveElement, loadMarket, status, calls };
};

test('1 the built page has the composer section with its four buttons', () => {
  const p = open();
  assert.ok(p.document.getElementById('composer'));
  for (const b of ['New pathway', 'Open', 'Build pathway', 'Save to work file']) assert.ok(p.cbtn(b), b);
});

test('2 an element saved in the element editor appears in the composer Add list', () => {
  const p = open();
  p.saveElement();
  p.cbtn('New pathway').click();
  const sel = p.c('select').find((x) => x.getAttribute('data-edit') === 'pick');
  assert.deepEqual([...sel.options].map((o) => o.value), ['demo.element']);
});

test('3 New, add, text, Build, Check shows the eight-layer table', () => {
  const p = open();
  p.saveElement();
  p.cbtn('New pathway').click();
  p.fillTexts(); p.pickAdd('demo.element');
  p.cbtn('Build pathway').click();
  p.c('button').find((b) => b.textContent === 'Check').click();
  assert.match(p.status(), /^Checked: /);
  assert.equal(p.c('table tbody tr').filter((tr) => tr.children.length === 6).length, 8);
});

test('4 Save puts the pathway in the workspace; Save work file reports the same count', () => {
  const p = open();
  p.saveElement();
  p.cbtn('New pathway').click();
  p.fillTexts(); p.pickAdd('demo.element');
  p.cbtn('Build pathway').click();
  p.cbtn('Save to work file').click();
  assert.equal(p.status(), 'Saved demo.path@0.1.0 to the workspace (2 artefacts). Nothing has been published.');
  p.ebtn('Save work file').click();
  assert.match(p.status(), /^Downloaded .* \(2 artefacts\)\./);
});

test('5 a loaded catalogue fills the composer select with pathways only and Open lists its elements', async () => {
  const p = open();
  await p.loadMarket([mk('demo.a'), mk('demo.b'), pathwayOf(['demo.a', 'demo.b'])]);
  const sel = p.c('select').find((x) => x.getAttribute('aria-label') === 'Pathway in the loaded catalogue');
  assert.deepEqual([...sel.options].map((o) => o.value), ['demo.path@0.1.0']);
  const esel = p.e('select').find((x) => x.getAttribute('aria-label') === 'Question set in the loaded catalogue');
  assert.deepEqual([...esel.options].map((o) => o.value), ['demo.a@0.1.0', 'demo.b@0.1.0']);
  p.cbtn('Open').click();
  assert.ok(p.c('li').some((li) => li.textContent.startsWith('demo.b')));
});

test('6 Build on a form with missing text shows the error on the page', () => {
  const p = open();
  p.cbtn('New pathway').click();
  p.cbtn('Build pathway').click();
  assert.equal(p.status(), 'The pathway could not be built.');
  assert.ok(p.c('[data-error]').length > 0);
});

test('7 editing the pathway text clears the Check result', () => {
  const p = open();
  p.saveElement();
  p.cbtn('New pathway').click();
  p.fillTexts(); p.pickAdd('demo.element');
  p.cbtn('Build pathway').click();
  p.c('button').find((b) => b.textContent === 'Check').click();
  const before = p.c('table').length;
  assert.ok(before > 0);
  p.cset('text.scope', 'Other scope.');
  assert.ok(p.c('table').length < before);
});

test('8 hostile typed text creates no node and no storage or network call', () => {
  const p = open();
  const evil = '<img src=x onerror=alert(1)><b>x</b><script>1</script>';
  p.cbtn('New pathway').click();
  p.cset('text.name', evil);
  p.cset('exclusions', evil);
  p.cbtn('Build pathway').click();
  assert.equal(p.q('#composer img, #composer b, #composer script').length, 0);
  assert.equal(p.cwhere('text.name').value, evil);
});
