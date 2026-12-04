// Row F9: the element editor view in jsdom (not wired). Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { newForm, formFromElement, setText, setField, addField } from '../src/element-form.js';
import { element } from '../vendor/ccis/ccis-sdk-element.js';
import { mountElementEditor, READ_ONLY, KEPT_NOTE } from '../src/element-form-view.js';

const setup = (form = newForm()) => {
  const dom = new JSDOM('<!doctype html><body><div id="r"></div></body>');
  const { document } = dom.window;
  const events = [];
  const view = mountElementEditor({ document, root: document.getElementById('r'), onEdit: (e) => events.push(e) });
  view.setForm(form);
  const change = (node) => node.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  const q = (sel) => [...document.querySelectorAll(sel)];
  const byWhere = (w) => q('[data-where]').find((c) => c.getAttribute('data-where') === w);
  return { dom, document, events, view, change, q, byWhere };
};
const spec = () => ({
  manifest: { id: 'demo.element', name: 'Demo', type: 'contextual-element', version: '0.1.0', publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft' },
  intent: { purpose: 'P.', setting: 'S.', population: 'Q.', exclusions: [], rationale: 'R.' },
  fields: [{ key: 'demoKey', label: 'Demo', type: 'string', cardinality: { min: 0, max: 1 }, epistemic: ['absent'], sourceClasses: ['imported'], concept: { codeSystem: { id: 'local', version: '1' }, code: 'demo.concept', mapping: { status: 'mapped' } } }],
  provenance: { origin: 'O', basis: 'B' },
});

test('1 a new form gives one control per name, a label for each and one field section', () => {
  const { q } = setup();
  assert.equal(q('details[data-where]').length, 1); // the closed help sections (class help) are not field sections
  assert.equal(q('[data-edit="text"]').length, 10);
  assert.equal(q('select').length, 2);
  assert.equal(q('input[type="checkbox"]').length, 6 + 8);
  assert.equal(q('label').length >= 10 + 1 + 14 + 7, true);
  assert.equal(q('[data-edit]').filter((c) => c.tagName !== 'BUTTON' && !c.closest('label')).length, 0);
  assert.equal(q('button').length, 5);
});

test('2 a text change reports kind, name and value', () => {
  const { events, change, byWhere } = setup();
  const c = byWhere('text.purpose');
  c.value = 'A purpose.';
  change(c);
  assert.deepEqual(events, [{ kind: 'text', name: 'purpose', value: 'A purpose.' }]);
});

test('3 field edits: select, checkbox gives the whole array, units lines, empty units null', () => {
  const { events, change, byWhere, q } = setup();
  const sel = byWhere('fields.0.type'); sel.value = 'quantity'; change(sel);
  const box = q('input[type="checkbox"]').find((c) => c.getAttribute('data-name') === 'epistemic' && c.value === 'unknown');
  box.checked = true; change(box);
  const u = byWhere('fields.0.units'); u.value = 'mmol/L\n\n%\n'; change(u);
  u.value = ''; change(u);
  assert.deepEqual(events, [
    { kind: 'field', index: 0, name: 'type', value: 'quantity' },
    { kind: 'field', index: 0, name: 'epistemic', value: ['unknown'] },
    { kind: 'field', index: 0, name: 'units', value: ['mmol/L', '%'] },
    { kind: 'field', index: 0, name: 'units', value: null },
  ]);
});

test('4 Add, Remove, Move and Check and build report events; a stray target reports nothing', () => {
  const { events, q, document, dom, change } = setup(addField(newForm()).form);
  const btn = (t) => q('button').filter((b) => b.textContent === t);
  btn('Add field')[0].click(); btn('Remove')[1].click(); btn('Move up')[1].click(); btn('Move down')[0].click(); btn('Check and build')[0].click();
  assert.deepEqual(events, [{ kind: 'add' }, { kind: 'remove', index: 1 }, { kind: 'move', index: 1, delta: -1 }, { kind: 'move', index: 0, delta: 1 }, { kind: 'build' }]);
  events.length = 0;
  const stray = document.createElement('div'); document.getElementById('r').append(stray);
  const fake = document.createElement('input'); fake.setAttribute('data-edit', 'text'); fake.setAttribute('data-name', '__proto__'); document.getElementById('r').append(fake);
  stray.click(); change(stray); change(fake); document.getElementById('r').dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  assert.deepEqual(events, []);
});

test('5 showResult lists errors, marks the named controls, and success says it is unchecked', () => {
  const { view, q, document, byWhere } = setup();
  view.showResult({ ok: false, errors: [{ code: 'S-003', where: 'fields.0.min', sentence: 'A member has the wrong type or an unacceptable value.' }, { code: 'S-002', where: 'text.id', sentence: 'A required member is missing.' }] });
  assert.ok(document.querySelector('[role="alert"]'));
  assert.equal(q('[role="alert"] li').length, 2);
  assert.equal(byWhere('fields.0.min').getAttribute('aria-invalid'), 'true');
  assert.equal(byWhere('text.id').getAttribute('aria-invalid'), 'true');
  assert.equal(q('[aria-invalid]').length, 2);
  view.showResult({ ok: true, artefact: { manifest: { id: 'demo.element', version: '0.1.0' } } });
  assert.equal(q('[aria-invalid]').length, 0);
  assert.match(document.body.textContent, /Built a question set \(demo\.element@0\.1\.0\)\. It has not been checked against the CCIS layers yet\./);
});

test('6 a non-draft form disables every control and says so; kept members are noted', () => {
  const a = JSON.parse(JSON.stringify(element(spec()))); a.manifest.status = 'rejected';
  const { q, document } = setup(formFromElement(a).form);
  assert.ok(q('[data-edit]').length > 10);
  assert.equal(q('[data-edit]').every((c) => c.disabled), true);
  assert.ok(document.body.textContent.includes(READ_ONLY));
  assert.ok(document.body.textContent.includes(KEPT_NOTE));
  assert.equal(setup().document.body.textContent.includes(READ_ONLY), false);
});

test('7 hostile strings in values and errors appear as values or text only', () => {
  const evil = '<img src=x onerror=alert(1)> <script>x</script> __proto__ \u202e';
  const count = (d) => d.querySelectorAll('*').length;
  const benign = setup();
  let f = newForm();
  for (const n of ['id', 'purpose', 'basis']) f = setText(f, n, evil).form;
  f = setField(f, 0, 'key', evil).form;
  f = setField(f, 0, 'units', [evil]).form;
  const { document, view, byWhere } = setup(f);
  assert.equal(count(document), count(benign.document) + 0);
  assert.equal(byWhere('text.purpose').value, evil);
  assert.equal(byWhere('fields.0.key').value, evil);
  assert.equal(document.querySelectorAll('img, script').length, 0);
  assert.equal([...document.querySelectorAll('*')].some((n) => n.getAttributeNames().some((a) => a.startsWith('on'))), false);
  const before = count(document);
  view.showResult({ ok: false, errors: [{ code: evil, where: evil, sentence: evil }] });
  assert.equal(count(document), before + 13); // alert box, strong, ul, li, then the error block: div, 3 sentences, details, summary and 3 detail lines
  assert.equal(document.querySelectorAll('img, script').length, 0);
});

test('8 the source has no inline handler, innerHTML, insertAdjacentHTML, document.write, storage, clock, network or randomness', () => {
  const src = readFileSync(new URL('../src/element-form-view.js', import.meta.url), 'utf8').split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
  for (const re of [/\sonclick|\sonerror|\.on[a-z]+\s*=/, /innerHTML|outerHTML|insertAdjacentHTML|document\.write/, /localStorage|sessionStorage|indexedDB|document\.cookie/, /Date\.now|new Date|performance\.now/, /fetch\(|XMLHttpRequest|WebSocket/, /Math\.random|getRandomValues/]) assert.doesNotMatch(src, re);
});
