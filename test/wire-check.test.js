// Row F13a: the built page with the Check button, validate panel and ownership report wired in, run in jsdom. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { element } from '../vendor/ccis/ccis-sdk-element.js';
import { emptyMarket, publishArtefact, indexText } from '../vendor/ccis/ccis-market.js';
import { buildApp } from '../scripts/build-app.js';
import { unresolvedOwners } from '../src/check-panel.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const bind = (code) => ({ codeSystem: { id: 'local', version: '0.1.0' }, code, mapping: { status: 'mapped' } });
const mk = (id, key, code, owner, label = 'Demo label') => JSON.parse(JSON.stringify(element({
  manifest: { id, name: 'Demo', type: 'contextual-element', version: '0.1.0', publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft' },
  intent: { purpose: 'P.', setting: 'S.', population: 'Q.', exclusions: [], rationale: 'R.' },
  fields: [{ key, label, type: 'string', cardinality: { min: 0, max: 1 }, epistemic: ['absent'], sourceClasses: ['imported'], ...(code ? { concept: bind(code) } : {}), ...(owner ? { ownedBy: owner } : {}) }],
  provenance: { origin: 'O', basis: 'B' },
})));
const market = (list) => { let m = emptyMarket(); for (const a of list) { const r = publishArtefact({ market: m, artefact: a }); assert.ok(r.ok, JSON.stringify(r)); m = r.market; } return m; };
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
  const q = (sel) => [...document.querySelectorAll(sel)];
  const fire = (n, type = 'change') => n.dispatchEvent(new dom.window.Event(type, { bubbles: true }));
  const btn = (t) => q('button').find((b) => b.textContent === t);
  const where = (w) => q('[data-where]').find((c) => c.getAttribute('data-where') === w);
  const set = (w, v) => { const c = where(w); c.value = v; fire(c); };
  const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
  const feed = async (input, items) => { Object.defineProperty(input, 'files', { value: items, configurable: true }); fire(input); await tick(); };
  const loadMarket = (list) => feed(q('#catalogue input')[0], picked(market(list)).map((i) => ({ webkitRelativePath: i.path, name: i.path, text: async () => i.text })));
  const openKey = (key) => { q('#editor select')[0].value = key; btn('Open').click(); };
  const fill = () => {
    for (const [n, v] of Object.entries({ id: 'demo.element', name: 'Demo', version: '0.1.0', publisherName: 'Synthetic', purpose: 'P.', setting: 'S.', population: 'Q.', rationale: 'R.', origin: 'O', basis: 'B' })) set(`text.${n}`, v);
    set('fields.0.key', 'demoKey'); set('fields.0.label', 'Demo label');
    for (const [name, value] of [['epistemic', 'absent'], ['sourceClasses', 'clinician-entered']]) { const c = q('input[type="checkbox"]').find((x) => x.getAttribute('data-name') === name && x.value === value); c.checked = true; fire(c); }
  };
  return { tick, dom, document, q, fire, btn, set, fill, loadMarket, openKey, status: () => document.getElementById('status').textContent, panel: () => q('#editor').map((n) => n.textContent).join(' ') };
};
const OWNER = { element: 'core.vitals', key: 'bpSys' };
const pkgText = () => JSON.stringify({
  manifest: { id: 'demo.local-terms', name: 'Demo terms', type: 'terminology-package', version: '0.1.0', publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft' },
  codeSystem: { id: 'local', version: '0.1.0' },
  concepts: [{ key: 'glucose', display: 'Glucose', category: 'test' }, { key: 'creatinine', display: 'Creatinine', category: 'test' }],
  provenance: { origin: 'Synthetic', basis: 'Demo' },
});
const pickConcept = async (p, key) => {
  const aria = (label) => p.q('select, input').find((n) => n.getAttribute('aria-label') === label);
  Object.defineProperty(aria('Clinical item package file'), 'files', { value: [{ text: async () => pkgText() }], configurable: true });
  p.fire(aria('Clinical item package file'));
  await p.tick();
  const sel = aria('Clinical item');
  sel.value = key;
  p.fire(sel);
};

test('1 Check before Build says to build first and draws no result', () => {
  const p = open();
  p.btn('New question set').click();
  p.btn('Check').click();
  assert.equal(p.status(), 'Build the question set first.');
  assert.match(p.panel(), /Nothing has been checked yet\./);
});

test('2 build then Check: passed, eight layer rows, checksum shown', () => {
  const p = open();
  p.btn('New question set').click();
  p.fill();
  p.btn('Check and build').click();
  p.btn('Check').click();
  assert.match(p.status(), /^Checked: passed, 0 errors, \d+ warnings\. Software checks only\.$/);
  assert.match(p.panel(), /Checked demo\.element@0\.1\.0: passed\./);
  assert.match(p.panel(), /Fingerprint sha256:[0-9a-f]{64}/);
  assert.equal(p.q('#editor table tbody tr').filter((tr) => tr.children.length === 6).length, 8);
});

test('3 a catalogue owner is known: the right owner passes; picking another concept fails at layer 5', async () => {
  const p = open();
  await p.loadMarket([mk('core.vitals', 'bpSys', 'glucose'), mk('htn.core', 'sbp', 'glucose', OWNER)]);
  p.openKey('htn.core@0.1.0');
  p.btn('Check and build').click();
  p.btn('Check').click();
  assert.match(p.panel(), /Checked htn\.core@0\.1\.0: passed\./);
  await pickConcept(p, 'creatinine');
  p.btn('Check and build').click();
  p.btn('Check').click();
  assert.match(p.panel(), /Checked htn\.core@0\.1\.0: failed\./);
  assert.match(p.panel(), /CCIS-V5-014/);
  assert.match(p.panel(), /Nothing was compiled: layer 5 \(graph-and-compatibility\) did not pass\./);
});

test('4 a second owner shows the warning and a flagged report row, and still compiles', async () => {
  const p = open();
  await p.loadMarket([mk('core.labs', 'glu', 'glucose'), mk('htn.core', 'sbp', 'creatinine')]);
  p.openKey('htn.core@0.1.0');
  await pickConcept(p, 'glucose');
  p.btn('Check and build').click();
  p.btn('Check').click();
  assert.match(p.panel(), /Clinical item Glucose \(glucose\) is already owned by core\.labs\.glu\./);
  assert.match(p.panel(), /second owner/);
  assert.match(p.panel(), /Compiled\./);
  const report = p.q('#editor details').find((d) => d.querySelector('summary')?.textContent === 'Who defines this question').textContent;
  assert.match(report, /glucose/);
  assert.doesNotMatch(report, /creatinine/); // the catalogue copy of the element being checked is replaced by the built one
});

test('5 an owner that is not loaded gives the skipped sentence', async () => {
  const p = open();
  await p.loadMarket([mk('htn.core', 'sbp', 'systolic-pressure', OWNER)]);
  p.openKey('htn.core@0.1.0');
  p.btn('Check and build').click();
  p.btn('Check').click();
  assert.match(p.panel(), /Owner question set core\.vitals is not loaded, so its owner check was skipped\./);
  assert.equal(unresolvedOwners(mk('a.b', 'k', 'c', OWNER), []).length, 1);
  assert.equal(unresolvedOwners(mk('a.b', 'k', 'c', OWNER), [mk('core.vitals', 'bpSys', 'c')]).length, 0);
});

test('6 editing the form clears the panel', () => {
  const p = open();
  p.btn('New question set').click();
  p.fill();
  p.btn('Check and build').click();
  p.btn('Check').click();
  assert.match(p.panel(), /Checked demo\.element/);
  p.set('text.purpose', 'Changed.');
  assert.match(p.panel(), /Nothing has been checked yet\./);
  assert.doesNotMatch(p.panel(), /Checked demo\.element/);
});

test('7 a hostile label is refused by CCIS and shown only as text', () => {
  const p = open();
  p.btn('New question set').click();
  p.fill();
  p.set('fields.0.label', '<img src=x onerror=alert(1)>');
  p.btn('Check and build').click();
  p.btn('Check').click();
  assert.match(p.panel(), /Checked demo\.element@0\.1\.0: failed\./);
  assert.equal(p.q('#editor img, #editor script').length, 0);
  assert.equal(p.q('#editor [onclick], #editor [onerror]').length, 0);
  assert.doesNotMatch(p.panel(), /onerror/);
});

test('8 no network or storage call, and index.html is current', () => {
  const p = open();
  p.btn('New question set').click();
  p.fill();
  p.btn('Check and build').click();
  p.btn('Check').click();
  assert.match(p.status(), /^Checked: /);
  assert.equal(buildApp(), html);
});
