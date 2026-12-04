// Row F10: the built page with the element editor wired in, run in jsdom. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { element } from '../vendor/ccis/ccis-sdk-element.js';
import { emptyMarket, publishArtefact, indexText } from '../vendor/ccis/ccis-market.js';
import { buildApp } from '../scripts/build-app.js';
import { newForm, setText } from '../src/element-form.js';
import { applyEdit } from '../src/editor-state.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const mk = (id, version, status) => {
  const a = JSON.parse(JSON.stringify(element({
    manifest: { id, name: 'Demo', type: 'contextual-element', version, publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft' },
    intent: { purpose: 'P.', setting: 'S.', population: 'Q.', exclusions: [], rationale: 'R.' },
    fields: [{ key: 'demoKey', label: 'Demo label', type: 'string', cardinality: { min: 0, max: 1 }, epistemic: ['absent'], sourceClasses: ['imported'] }],
    provenance: { origin: 'O', basis: 'B' },
  })));
  a.manifest.status = status;
  return a;
};
const market = () => { let m = emptyMarket(); for (const a of [mk('dm.core', '0.1.0', 'draft'), mk('dm.core', '0.2.0', 'deprecated')]) { const r = publishArtefact({ market: m, artefact: a }); assert.ok(r.ok, JSON.stringify(r)); m = r.market; } return m; };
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
  const fill = () => {
    for (const [n, v] of Object.entries({ id: 'demo.element', name: 'Demo', version: '0.1.0', publisherName: 'Synthetic', purpose: 'P.', setting: 'S.', population: 'Q.', rationale: 'R.', origin: 'O', basis: 'B' })) set(`text.${n}`, v);
    set('fields.0.key', 'demoKey'); set('fields.0.label', 'Demo label');
    for (const [name, value] of [['epistemic', 'absent'], ['sourceClasses', 'clinician-entered']]) { const c = q('input[type="checkbox"]').find((x) => x.getAttribute('data-name') === name && x.value === value); c.checked = true; fire(c); }
  };
  const loadMarket = async () => {
    const input = q('#catalogue input')[0];
    Object.defineProperty(input, 'files', { value: picked(market()).map((i) => ({ webkitRelativePath: i.path, name: i.path, text: async () => i.text })), configurable: true });
    fire(input); await tick();
  };
  return { dom, document, q, fire, btn, where, set, fill, tick, loadMarket, status: () => document.getElementById('status').textContent };
};

test('1 the page has the editor section, New, Open, Save and a status', () => {
  const { document, btn, status } = open();
  assert.ok(document.querySelector('section#editor'));
  for (const t of ['New question set', 'Open', 'Save to work file']) assert.ok(btn(t), t);
  assert.ok(document.querySelector('#editor select'));
  assert.ok(status().length > 0);
});

test('2 New, typed values and Check and build give the built sentence, then Save keeps it in the workspace', () => {
  const { document, btn, fill, status } = open();
  btn('New question set').click();
  fill();
  btn('Check and build').click();
  assert.match(document.body.textContent, /Built a question set \(demo\.element@0\.1\.0\)/);
  btn('Save to work file').click();
  assert.equal(status(), 'Saved demo.element@0.1.0 to the work file (1 items). Nothing has been published.');
});

test('3 Save before a build says to build first', () => {
  const { btn, status } = open();
  btn('New question set').click();
  btn('Save to work file').click();
  assert.equal(status(), 'Build the question set first.');
});

test('4 an edit after a build clears it, so Save is refused again', () => {
  const { btn, fill, set, status } = open();
  btn('New question set').click();
  fill();
  btn('Check and build').click();
  set('text.purpose', 'Changed.');
  btn('Save to work file').click();
  assert.equal(status(), 'Build the question set first.');
});

test('5 a picked market fills the Open list; opening a draft shows its fields and values, editable', async () => {
  const { document, q, btn, where, loadMarket, status } = open();
  await loadMarket();
  assert.deepEqual([...q('#editor select')[0].querySelectorAll('option')].map((o) => o.value), ['dm.core@0.1.0', 'dm.core@0.2.0']);
  q('#editor select')[0].value = 'dm.core@0.1.0';
  btn('Open').click();
  assert.equal(q('#editor details').filter((d) => d.querySelector('summary')?.textContent !== 'Who defines this question' && !d.classList.contains('help')).length, 1);
  assert.equal(where('text.id').value, 'dm.core');
  assert.equal(where('fields.0.key').value, 'demoKey');
  assert.equal(where('text.id').disabled, false);
  assert.equal(status(), 'Opened dm.core@0.1.0.');
  btn('Check and build').click();
  assert.match(document.body.textContent, /Built a question set \(dm\.core@0\.1\.0\)/);
});

test('6 a non-draft opens read-only and Save says nothing was saved', async () => {
  const { q, btn, loadMarket, status } = open();
  await loadMarket();
  q('#editor select')[0].value = 'dm.core@0.2.0';
  btn('Open').click();
  assert.match(status(), /read-only/);
  assert.equal(q('#editor [data-edit]').every((c) => c.disabled), true);
  btn('Save to work file').click();
  assert.equal(status(), 'Only a draft can be edited. Nothing was saved.');
});

test('7 applyEdit: each kind, redraw flags, exclusions lines, unknown kind unchanged', () => {
  const f = newForm();
  const r1 = applyEdit(f, { kind: 'text', name: 'id', value: 'a.b' });
  assert.deepEqual([r1.ok, r1.redraw, r1.form.text.id], [true, false, 'a.b']);
  const r2 = applyEdit(r1.form, { kind: 'field', index: 0, name: 'key', value: 'k' });
  assert.deepEqual([r2.ok, r2.redraw, r2.form.fields[0].key], [true, false, 'k']);
  const r3 = applyEdit(r2.form, { kind: 'exclusions', value: ['one', 'two'] });
  assert.deepEqual([r3.ok, r3.redraw, [...r3.form.exclusions]], [true, false, ['one', 'two']]);
  const r4 = applyEdit(r3.form, { kind: 'add' });
  assert.deepEqual([r4.ok, r4.redraw, r4.form.fields.length], [true, true, 2]);
  const r5 = applyEdit(r4.form, { kind: 'move', index: 1, delta: -1 });
  assert.deepEqual([r5.redraw, r5.form.fields[1].key], [true, 'k']);
  const r6 = applyEdit(r5.form, { kind: 'remove', index: 0 });
  assert.deepEqual([r6.redraw, r6.form.fields.length], [true, 1]);
  for (const bad of [{ kind: 'nope' }, { kind: 'exclusions', value: 'x' }, { kind: 'text', name: 'zzz', value: 'x' }, null]) {
    const r = applyEdit(f, bad);
    assert.deepEqual([r.ok, r.redraw, r.form === f], [false, false, true]);
  }
  assert.equal(setText(f, 'id', 'x').ok, true);
});

test('8 index.html equals a fresh build and the sources use no storage, network, clock or markup writes', () => {
  assert.equal(html, buildApp());
  for (const f of ['studio-app.js', 'editor-state.js']) {
    const src = readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8').split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
    assert.doesNotMatch(src, /innerHTML|outerHTML|insertAdjacentHTML|document\.write|localStorage|sessionStorage|indexedDB|fetch\(|Date\.now|new Date|Math\.random/, f);
  }
});
