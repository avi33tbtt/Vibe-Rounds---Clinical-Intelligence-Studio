// Row F16b: the pathway composer mount in jsdom (not on the page). Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { element } from '../vendor/ccis/ccis-sdk-element.js';
import { emptyMarket, publishArtefact, indexText } from '../vendor/ccis/ccis-market.js';
import { loadCatalogue } from '../src/catalogue.js';
import { emptyWorkspace, putArtefact } from '../src/workspace.js';
import { newPathwayForm, setText, pickElement, pathwayFromForm } from '../src/pathway-form.js';
import { mountPathwayComposer, BUILD_FIRST, NOT_CHECKED, BUILD_FAILED, CANNOT_SAVE, PICK_FIRST, START_FIRST } from '../src/pathway-composer.js';

const el = (id, tags) => JSON.parse(JSON.stringify(element({
  manifest: { id, name: 'Demo', type: 'contextual-element', version: '0.1.0', publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft' },
  intent: { purpose: 'P.', setting: 'S.', population: 'Q.', exclusions: [], rationale: 'R.' },
  fields: [{ key: 'a', label: 'Label a', type: 'string', cardinality: { min: 0, max: 1 }, epistemic: ['absent'], sourceClasses: ['imported'], ...(tags ? { contexts: tags } : {}) }],
  provenance: { origin: 'O', basis: 'B' },
})));
const TEXT = { id: 'demo.path', name: 'Demo path', version: '0.1.0', publisherName: 'Synthetic', scope: 'Scope.', intendedUse: 'Use.' };
const good = (elements) => { let f = newPathwayForm(); for (const [n, v] of Object.entries(TEXT)) f = setText(f, n, v).form; for (const e of elements) f = pickElement(f, e).form; return f; };
const market = (list) => { let m = emptyMarket(); for (const a of list) { const r = publishArtefact({ market: m, artefact: a }); assert.ok(r.ok, JSON.stringify(r)); m = r.market; } return m; };
const catalogueOf = (list) => { const m = market(list); const r = loadCatalogue([{ path: 'market/index.json', text: indexText(m) }, ...Object.entries(m.files).map(([p, text]) => ({ path: `market/${p}`, text }))]); assert.ok(r.ok, JSON.stringify(r)); return r.catalogue; };
const A = el('demo.a', ['diabetes']), B = el('demo.b');

const setup = ({ catalogue = null, elements = [A, B], save = () => ({ ok: true, sentence: 'Saved it.' }) } = {}) => {
  const dom = new JSDOM('<!doctype html><body><div id="r"></div></body>');
  const { document } = dom.window;
  let workspace = emptyWorkspace();
  for (const e of elements) workspace = putArtefact(workspace, e).workspace;
  const said = [], saved = [];
  const m = mountPathwayComposer({ document, root: document.getElementById('r'), getCatalogue: () => catalogue, getWorkspace: () => workspace, onSave: (a) => { saved.push(a); return save(a); }, say: (s) => said.push(s) });
  const q = (s) => [...document.querySelectorAll(s)];
  const btn = (t) => q('button').find((b) => b.textContent === t);
  const where = (w) => q('[data-where]').find((c) => c.getAttribute('data-where') === w);
  const fire = (n, type = 'change') => n.dispatchEvent(new dom.window.Event(type, { bubbles: true }));
  const set = (w, v) => { const c = where(w); c.value = v; fire(c); };
  const add = (id) => { const s = q('select').find((x) => x.getAttribute('data-edit') === 'pick'); s.value = id; fire(s); btn('Add question set').click(); };
  return { dom, document, m, q, btn, where, fire, set, add, said, saved, setWorkspace: (w) => { workspace = w; } };
};
const fillText = (t) => { for (const [n, v] of Object.entries(TEXT)) t.set(`text.${n}`, v); };

test('1 the mount draws the bar and the three views; New shows an editable form', () => {
  const t = setup();
  for (const b of ['New pathway', 'Open', 'Save to work file', 'Build pathway', 'Check']) assert.ok(t.btn(b), b);
  assert.equal(t.q('[data-where="text.id"]').length, 0);
  t.btn('New pathway').click();
  assert.ok(t.where('text.id'));
  assert.equal(t.where('text.id').disabled, false);
});

test('2 a text edit keeps the control node; add-element redraws and lists the id', () => {
  const t = setup();
  t.btn('New pathway').click();
  const node = t.where('text.name');
  t.set('text.name', 'Changed');
  assert.equal(t.where('text.name'), node);
  assert.equal(t.where('text.name').value, 'Changed');
  t.add('demo.a');
  assert.notEqual(t.where('text.name'), node);
  assert.ok(t.q('li').some((li) => li.textContent.startsWith('demo.a')));
});

test('3 a refused edit says a fixed sentence and keeps the form', () => {
  const t = setup();
  t.btn('New pathway').click();
  t.add('demo.a');
  t.add('demo.a');
  assert.equal(t.said.length, 1);
  assert.ok(!t.said[0].includes('demo.a'));
  assert.equal(t.q('li').filter((li) => li.textContent.startsWith('demo.a')).length, 1);
});

test('4 Build on an empty form shows errors on the views; a good form says it is not checked', () => {
  const t = setup();
  t.btn('Build pathway').click();
  assert.equal(t.said.at(-1), START_FIRST);
  t.btn('New pathway').click();
  t.btn('Build pathway').click();
  assert.equal(t.said.at(-1), BUILD_FAILED);
  assert.ok(t.q('[data-error]').length > 0);
  fillText(t); t.add('demo.a');
  t.btn('Build pathway').click();
  assert.equal(t.said.at(-1), NOT_CHECKED);
  assert.equal(t.q('[data-error]').length, 0);
});

test('5 Check after Build shows the eight-layer result; any edit clears it', () => {
  const t = setup();
  t.btn('New pathway').click();
  fillText(t); t.add('demo.a');
  t.btn('Build pathway').click();
  t.btn('Check').click();
  assert.match(t.said.at(-1), /^Checked: /);
  assert.ok(t.q('table').length > 0);
  const before = t.q('table').length;
  t.set('text.scope', 'Other scope.');
  assert.ok(t.q('table').length < before);
  t.btn('Save to work file').click();
  assert.equal(t.said.at(-1), BUILD_FIRST);
});

test('6 Open shows a catalogue pathway; an empty choice is refused', () => {
  const pw = pathwayFromForm(good([A, B])).artefact;
  const t = setup({ catalogue: catalogueOf([A, B, JSON.parse(JSON.stringify(pw))]) });
  t.m.refill();
  const sel = t.q('select').find((s) => s.getAttribute('aria-label') === 'Pathway in the loaded catalogue');
  assert.deepEqual([...sel.options].map((o) => o.value), ['demo.path@0.1.0']);
  t.btn('Open').click();
  assert.ok(t.q('li').some((li) => li.textContent.startsWith('demo.b')));
  const none = setup();
  none.btn('Open').click();
  assert.equal(none.said.at(-1), PICK_FIRST);
});

test('7 Save is refused before Build and when read-only; after Build onSave runs once and its sentence is said', () => {
  const t = setup();
  t.btn('New pathway').click();
  t.btn('Save to work file').click();
  assert.equal(t.saved.length, 0);
  fillText(t); t.add('demo.a');
  t.btn('Build pathway').click();
  t.btn('Save to work file').click();
  assert.equal(t.saved.length, 1);
  assert.equal(t.saved[0].manifest.id, 'demo.path');
  assert.equal(t.said.at(-1), 'Saved it.');
  const pw = JSON.parse(JSON.stringify(pathwayFromForm(good([A])).artefact));
  pw.manifest.status = 'submitted';
  const ro = setup({ catalogue: catalogueOf([A, pw]) });
  ro.m.refill();
  ro.btn('Open').click();
  ro.btn('Save to work file').click();
  assert.equal(ro.said.at(-1), CANNOT_SAVE);
  assert.equal(ro.saved.length, 0);
});

test('8 hostile strings land as text and create no node', () => {
  const evil = '<img src=x onerror=alert(1)><b>x</b>';
  const H = el('demo.h', ['diabetes']);
  H.manifest.id = evil;
  const t = setup({ elements: [A] });
  t.btn('New pathway').click();
  t.set('text.name', evil);
  t.set('exclusions', evil);
  assert.equal(t.q('img, b, script').length, 0);
  assert.equal(t.where('text.name').value, evil);
  t.setWorkspace(putArtefact(putArtefact(emptyWorkspace(), A).workspace, H).workspace);
  t.m.show(good([A]));
  assert.equal(t.q('img, b, script').length, 0);
});
