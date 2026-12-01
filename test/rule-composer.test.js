// Row F26b: the rule builder mount in jsdom (not on the page). Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { rulePack } from '../vendor/ccis/ccis-sdk-rules.js';
import { element } from '../vendor/ccis/ccis-sdk-element.js';
import { emptyMarket, publishArtefact, indexText } from '../vendor/ccis/ccis-market.js';
import { loadCatalogue } from '../src/catalogue.js';
import { emptyWorkspace, putArtefact } from '../src/workspace.js';
import { newPathwayForm, setText, pickElement, pathwayFromForm } from '../src/pathway-form.js';
import { openRuleFormFromCatalogue } from '../src/rule-state.js';
import { mountRuleBuilder, BUILD_FIRST, NOT_CHECKED, BUILD_FAILED, CANNOT_SAVE, PICK_FIRST, START_FIRST } from '../src/rule-composer.js';
import { BUILD_FIRST as CHECK_BUILD_FIRST } from '../src/check-panel.js';
import { EMPTY_PANEL } from '../src/validate-panel-view.js';

const ref = (id) => ({ ref: 'input', id });
const json = (x) => JSON.parse(JSON.stringify(x));
const SPEC = {
  manifest: { id: 'demo.rules', name: 'Demo rules', type: 'rule-pack', version: '0.1.0', publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft' },
  class: 'data-quality', scope: { pathways: [{ type: 'pathway', id: 'demo.path', range: '0.1.0' }] },
  inputs: [{ id: 'a', concept: 'demo.a', read: 'latest' }],
  parameters: [],
  rules: [{ id: 'rMissing', kind: 'missing', severity: 'info', when: { op: 'not', args: [{ op: 'is-present', args: [ref('a')] }] }, message: { template: 'No value.' } }],
  tests: ['fires', 'does-not-fire', 'not-evaluated'].map((expect, i) => ({ id: `c${i}`, rule: 'rMissing', fixture: `f${i}`, synthetic: true, enables: [], expect })),
  provenance: { origin: 'Synthetic origin', basis: 'Synthetic basis' }, sourceNote: 'Synthetic note.',
};
const A1 = json(element({
  manifest: { id: 'demo.a', name: 'Demo', type: 'contextual-element', version: '0.1.0', publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft' },
  intent: { purpose: 'P.', setting: 'S.', population: 'Q.', exclusions: [], rationale: 'R.' },
  fields: [{ key: 'a', label: 'Label a', type: 'string', cardinality: { min: 0, max: 1 }, epistemic: ['absent'], sourceClasses: ['imported'] }],
  provenance: { origin: 'O', basis: 'B' },
}));
const pathwayArtefact = () => {
  let pf = newPathwayForm();
  for (const [n, v] of Object.entries({ id: 'demo.path', name: 'P', version: '0.1.0', publisherName: 'S', scope: 'S.', intendedUse: 'U.' })) pf = setText(pf, n, v).form;
  const b = pathwayFromForm(pickElement(pf, A1).form);
  assert.ok(b.ok, JSON.stringify(b));
  return b.artefact;
};
const catalogue = () => {
  let m = emptyMarket();
  for (const a of [A1, pathwayArtefact(), json(rulePack(SPEC))]) { const r = publishArtefact({ market: m, artefact: a }); assert.ok(r.ok, JSON.stringify(r)); m = r.market; }
  const r = loadCatalogue([{ path: 'market/index.json', text: indexText(m) }, ...Object.entries(m.files).map(([p, text]) => ({ path: `market/${p}`, text }))]);
  assert.ok(r.ok, JSON.stringify(r));
  return r.catalogue;
};
const KEY = 'demo.rules@0.1.0';

const setup = ({ cat = null, save = () => ({ ok: true, sentence: 'Saved it.' }) } = {}) => {
  const dom = new JSDOM('<!doctype html><body><div id="r"></div></body>');
  const { document } = dom.window;
  let workspace = emptyWorkspace();
  const said = [], saved = [];
  const m = mountRuleBuilder({ document, root: document.getElementById('r'), getCatalogue: () => cat, getWorkspace: () => workspace, onSave: (a) => { saved.push(a); return save(a); }, say: (s) => said.push(s) });
  const q = (s) => [...document.querySelectorAll(s)];
  const btn = (t) => q('button').find((b) => b.textContent === t);
  const where = (w) => q('[data-where]').find((c) => c.getAttribute('data-where') === w);
  const fire = (n, type = 'change') => n.dispatchEvent(new dom.window.Event(type, { bubbles: true }));
  const set = (w, v) => { const c = where(w); c.value = v; fire(c); };
  return { dom, document, m, q, btn, where, fire, set, said, saved, setWorkspace: (w) => { workspace = w; }, pick: () => q('select').find((s) => s.getAttribute('aria-label') === 'Record checks in the loaded catalogue') };
};
const open = (t) => { t.pick().value = KEY; t.btn('Open').click(); };

test('1 the mount draws the bar, the views and the tester; New shows an editable form', () => {
  const t = setup();
  for (const b of ['New record checks', 'Open', 'Save to work file', 'Build record checks', 'Check', 'Run']) assert.ok(t.btn(b), b);
  assert.equal(t.where('text.id'), undefined);
  t.btn('New record checks').click();
  assert.ok(t.where('text.id'));
  assert.ok(t.btn('Add input') && t.btn('Add rule') && t.btn('Add test'));
});

test('2 a text edit keeps the same node; add input redraws and lists the row', () => {
  const t = setup();
  t.btn('New record checks').click();
  const node = t.where('text.name');
  t.set('text.name', 'Typed');
  assert.equal(t.where('text.name'), node);
  assert.equal(t.where('text.name').value, 'Typed');
  assert.equal(t.q('[data-where^="inputs."]').length, 0);
  t.btn('Add input').click();
  assert.equal(t.q('[data-where^="inputs."]').length, 1);
  assert.notEqual(t.where('text.name'), node);
});

test('3 a refused edit says its fixed sentence and keeps the form', () => {
  const pw = putArtefact(emptyWorkspace(), pathwayArtefact()).workspace;
  const t = setup();
  t.setWorkspace(pw);
  t.btn('New record checks').click();
  const s = t.q('select').find((x) => x.getAttribute('data-edit') === 'pick');
  s.value = 'demo.path'; t.fire(s);
  t.setWorkspace(emptyWorkspace());
  t.btn('Add pathway').click();
  assert.equal(t.said.length, 2);
  assert.notEqual(t.said[1], 'New record checks. Fill in the form, then Build.');
  assert.equal(t.q('[data-where^="scope."]').length, 0);
});

test('4 Build on an empty form shows errors on the views; a good form says not checked', () => {
  const t = setup({ cat: catalogue() });
  t.btn('Build record checks').click();
  assert.equal(t.said.at(-1), START_FIRST);
  t.btn('New record checks').click();
  t.btn('Build record checks').click();
  assert.equal(t.said.at(-1), BUILD_FAILED);
  assert.ok(t.q('.error').length > 0);
  open(t);
  t.btn('Build record checks').click();
  assert.equal(t.said.at(-1), NOT_CHECKED);
});

test('5 Check after Build shows a result; any edit clears the build', () => {
  const t = setup({ cat: catalogue() });
  open(t);
  t.btn('Build record checks').click();
  t.btn('Check').click();
  assert.match(t.said.at(-1), /^Checked: /);
  const shown = t.btn('Check').nextSibling.nextSibling; // the result area of the Check panel
  assert.match(shown.textContent, /^Checked demo\.rules@0\.1\.0/);
  t.set('text.name', 'Changed');
  assert.equal(shown.textContent, EMPTY_PANEL);
  t.btn('Check').click();
  assert.equal(t.said.at(-1), CHECK_BUILD_FIRST);
});

test('6 Open takes a rule pack from the catalogue; a pathway key and no catalogue are refused', () => {
  const none = setup();
  none.btn('Open').click();
  assert.equal(none.said.at(-1), PICK_FIRST);
  const t = setup({ cat: catalogue() });
  assert.equal(t.pick().options.length, 1);
  open(t);
  assert.equal(t.where('text.id').value, 'demo.rules');
  assert.equal(t.q('[data-where^="rules."]').length, 1);
  const o = t.document.createElement('option'); o.value = 'demo.path@0.1.0'; o.textContent = 'x';
  t.pick().append(o); t.pick().value = 'demo.path@0.1.0';
  t.said.length = 0;
  t.btn('Open').click();
  assert.deepEqual(t.said, [PICK_FIRST]);
  assert.equal(openRuleFormFromCatalogue(catalogue(), 'demo.path@0.1.0').ok, false);
});

test('7 Save is refused before Build and when read-only; onSave runs once after Build', () => {
  const t = setup({ cat: catalogue() });
  open(t);
  t.btn('Save to work file').click();
  assert.equal(t.said.at(-1), BUILD_FIRST);
  assert.equal(t.saved.length, 0);
  t.btn('Build record checks').click();
  t.btn('Save to work file').click();
  assert.equal(t.saved.length, 1);
  assert.equal(t.saved[0].manifest.id, 'demo.rules');
  assert.equal(t.said.at(-1), 'Saved it.');
  const f = openRuleFormFromCatalogue(catalogue(), KEY).form;
  t.m.show({ ...f, editable: false });
  t.btn('Save to work file').click();
  assert.equal(t.said.at(-1), CANNOT_SAVE);
  assert.equal(t.saved.length, 1);
});

test('8 hostile strings land as text and create no node', () => {
  const t = setup();
  t.btn('New record checks').click();
  const bad = '<img src=x onerror=alert(1)><script>1</script>';
  t.set('text.name', bad);
  t.btn('Add input').click();
  const idBox = t.q('[data-where^="inputs."] input')[0];
  idBox.value = bad; t.fire(idBox);
  t.btn('Build record checks').click();
  assert.equal(t.q('img').length + t.q('script').length, 0);
  assert.equal(t.where('text.name').value, bad);
});
