// Row F26c: the built page with the rule pack builder wired in, run in jsdom. Synthetic data only. Not for clinical use.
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
const CATALOGUE = () => [mk('demo.a'), pathwayArtefact(), json(rulePack(SPEC()))];

test('1 the built page has the rules section with its six buttons', () => {
  const p = open();
  assert.ok(p.document.getElementById('rules'));
  for (const b of ['New record checks', 'Open', 'Build record checks', 'Save to work file', 'Check', 'Run']) assert.ok(p.rbtn(b), b);
});

test('2 a loaded catalogue fills the rules select; Open shows its rules; the composer select lists only pathways', async () => {
  const p = open();
  assert.equal(p.rpick().options.length, 0);
  await p.loadMarket(CATALOGUE());
  assert.deepEqual([...p.rpick().options].map((o) => o.value), [KEY]);
  p.openPack();
  assert.equal(p.r('[data-where^="rules."]').length, 1);
  assert.equal(p.rwhere('text.id').value, 'demo.rules');
  const sel = p.c('select').find((x) => x.getAttribute('aria-label') === 'Pathway in the loaded catalogue');
  assert.deepEqual([...sel.options].map((o) => o.value), ['demo.path@0.1.0']);
});

test('3 a pathway saved in the composer appears in the rule scope Add list', () => {
  const p = open();
  p.rbtn('New record checks').click();
  const pickOf = () => p.r('select').find((x) => x.getAttribute('data-edit') === 'pick');
  assert.deepEqual([...pickOf().options].map((o) => o.value), []);
  p.savePathway();
  p.rbtn('New record checks').click();
  assert.deepEqual([...pickOf().options].map((o) => o.value), ['demo.path']);
});

test('4 an incomplete form shows an error; an opened pack builds and Check shows the table', async () => {
  const p = open();
  await p.loadMarket(CATALOGUE());
  p.rbtn('New record checks').click();
  p.rbtn('Build record checks').click();
  assert.match(p.status(), /could not be built/);
  assert.ok(p.r('.error').length > 0);
  p.openPack();
  p.rbtn('Build record checks').click();
  assert.match(p.status(), /not been checked/);
  p.rbtn('Check').click();
  assert.match(p.status(), /^Checked: /);
  assert.ok(p.r('table').length > 0);
});

test('5 Save puts the pack in the workspace and Save work file reports the same count', async () => {
  const p = open();
  await p.loadMarket(CATALOGUE());
  p.openPack();
  p.rbtn('Build record checks').click();
  p.rbtn('Save to work file').click();
  assert.match(p.status(), /Saved demo\.rules@0\.1\.0 to the work file \(1 items\)\. Nothing has been published\./);
  const save = p.q('#editor button').find((b) => b.textContent === 'Save work file');
  assert.ok(save);
  save.click();
  assert.match(p.status(), /1 items/);
  assert.equal(p.calls.length, 1);
});

test('6 editing the pack text clears the Check result', async () => {
  const p = open();
  await p.loadMarket(CATALOGUE());
  p.openPack();
  p.rbtn('Build record checks').click();
  p.rbtn('Check').click();
  assert.ok(p.r('table').length > 0);
  p.rset('text.name', 'Changed');
  assert.equal(p.r('table').length, 0);
  assert.ok(p.r('p').some((x) => x.textContent === 'Nothing has been checked yet.'));
});

test('7 Run with a sample context file and a time shows the trace rows', async () => {
  const p = open();
  await p.loadMarket(CATALOGUE());
  p.openPack();
  const [file, when] = [p.r('[data-rule-tester] input[type="file"]')[0], p.r('[data-rule-tester] input[type="text"]')[0]];
  await p.feed(file, [{ text: async () => JSON.stringify({ contextForm: 'ccis-context/1', observations: [] }) }]);
  when.value = '2026-02-01T00:00:00Z';
  p.rbtn('Run').click();
  const rows = p.r('[data-rule-tester] ul.results li').map((t) => t.textContent);
  assert.equal(rows.length, 1, JSON.stringify(rows));
  assert.match(rows[0], /^! Fired rMissing/);
});

test('8 hostile typed text creates no node, storage or network call', async () => {
  const p = open();
  await p.loadMarket(CATALOGUE());
  p.openPack();
  const bad = '<img src=x onerror=alert(1)><script>1</script>';
  p.rset('text.name', bad);
  p.rset('text.sourceNote', bad);
  assert.equal(p.rwhere('text.name').value, bad);
  p.rbtn('Build record checks').click();
  p.rbtn('Check').click();
  assert.equal(p.q('img').length, 0);
  assert.equal(p.q('script').length, 1); // the page's own script only
  assert.ok(p.status().length > 0);
});
