// Row F15c: the pathway composer view, contexts and report, in jsdom (not wired). Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { element } from '../vendor/ccis/ccis-sdk-element.js';
import { newPathwayForm, pickElement } from '../src/pathway-form.js';
import { addContext, setContextElement } from '../src/pathway-contexts.js';
import { mountPathwayContexts, MISMATCH, PROPOSE_NOTE } from '../src/pathway-contexts-view.js';
import { READ_ONLY } from '../src/pathway-form-view.js';

const el = (id) => JSON.parse(JSON.stringify(element({
  manifest: { id, name: 'Demo', type: 'contextual-element', version: '0.1.0', publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft' },
  intent: { purpose: 'P.', setting: 'S.', population: 'Q.', exclusions: [], rationale: 'R.' },
  fields: [{ key: 'a', label: 'Label a', type: 'string', cardinality: { min: 0, max: 1 }, epistemic: ['absent'], sourceClasses: ['imported'] }],
  provenance: { origin: 'O', basis: 'B' },
})));
// elements a, b; contexts: diabetes (a), ckd (empty)
const base = () => { let f = pickElement(pickElement(newPathwayForm(), el('demo.a')).form, el('demo.b')).form; f = addContext(f, 'diabetes').form; f = setContextElement(f, 0, 'demo.a', true).form; return addContext(f, 'ckd').form; };
const REPORT = [
  { element: 'demo.a', tags: ['diabetes'], listedUnder: ['diabetes'], agrees: true },
  { element: 'demo.b', tags: ['ckd'], listedUnder: ['diabetes'], agrees: false },
  { element: 'demo.c', tags: null, listedUnder: [], agrees: null },
];
const setup = (form = base(), report = REPORT) => {
  const dom = new JSDOM('<!doctype html><body><div id="r"></div></body>');
  const { document } = dom.window;
  const events = [];
  const view = mountPathwayContexts({ document, root: document.getElementById('r'), onEdit: (e) => events.push(e) });
  view.setForm(form, { report });
  const fire = (n, t) => n.dispatchEvent(new dom.window.Event(t, { bubbles: true }));
  const q = (s) => [...document.querySelectorAll(s)];
  const btn = (title) => q('button').filter((b) => b.textContent === title);
  return { document, events, view, fire, q, btn };
};

test('1 draws a details per context, a checkbox per picked element, the right ones checked, and the Add select without used tags', () => {
  const { q } = setup();
  assert.equal(q('details').length, 2);
  const boxes = q('details')[0].querySelectorAll('input[type="checkbox"]');
  assert.deepEqual([...boxes].map((b) => b.checked), [true, false]);
  assert.equal(q('details')[1].querySelectorAll('input[type="checkbox"]').length, 2);
  assert.deepEqual(q('select option').map((o) => o.value), ['hypertension']);
});

test('2 label edit and Remove report the right shape and apply nothing', () => {
  const { q, btn, fire, events } = setup();
  const label = q('[data-edit="context-label"]')[1]; label.value = 'Kidney'; fire(label, 'change');
  fire(btn('Remove context')[0], 'click');
  assert.deepEqual(events, [{ kind: 'context-label', index: 1, value: 'Kidney' }, { kind: 'remove-context', index: 0 }]);
  assert.equal(label.value, 'Kidney');
});

test('3 checking and unchecking an element report context-element with on true and false', () => {
  const { q, fire, events } = setup();
  const [on, off] = q('details')[0].querySelectorAll('input[type="checkbox"]');
  off.checked = true; fire(off, 'change');
  on.checked = false; fire(on, 'change');
  assert.deepEqual(events, [{ kind: 'context-element', index: 0, id: 'demo.b', on: true }, { kind: 'context-element', index: 0, id: 'demo.a', on: false }]);
});

test('4 add-context reports a tag, and nothing when all three tags are used', () => {
  const { btn, fire, events } = setup();
  fire(btn('Add context')[0], 'click');
  assert.deepEqual(events, [{ kind: 'add-context', tag: 'hypertension' }]);
  const full = setup(addContext(base(), 'hypertension').form);
  fire(full.btn('Add context')[0], 'click');
  assert.equal(full.events.length, 0);
});

test('5 the report shows Yes, No and Unknown, mismatch only on No, and not loaded for null tags', () => {
  const { q } = setup();
  const rows = q('tbody tr');
  assert.deepEqual(rows.map((r) => r.children[3].textContent), ['Yes', 'No', 'Unknown']);
  assert.deepEqual(rows.map((r) => r.className), ['', 'mismatch', '']);
  assert.equal(rows[1].children[4].textContent, MISMATCH);
  assert.equal(rows[2].children[1].textContent, 'not loaded');
  assert.equal(rows[2].children[2].textContent, '(none)');
  assert.equal(setup(base(), []).q('tbody tr').length, 0);
});

test('6 Propose reports propose; a non-editable form disables controls and shows the sentence', () => {
  const { btn, fire, events, document } = setup();
  fire(btn('Propose contexts')[0], 'click');
  assert.deepEqual(events, [{ kind: 'propose' }]);
  assert.ok(document.body.textContent.includes(PROPOSE_NOTE));
  const f = JSON.parse(JSON.stringify(base())); f.editable = false;
  const ro = setup(f);
  assert.ok(ro.document.body.textContent.includes(READ_ONLY));
  assert.ok(ro.q('input, select, button').every((c) => c.disabled));
});

test('7 hostile strings appear as text; showErrors marks contexts; setForm twice keeps one listener', () => {
  const evil = '<img src=x onerror=alert(1)><script>alert(2)</script>';
  const f = JSON.parse(JSON.stringify(base()));
  f.contexts[0].id = evil; f.contexts[0].label = evil; f.elements[0].id = evil;
  const { q, view, fire, events } = setup(f, [{ element: evil, tags: [evil], listedUnder: [evil], agrees: false }]);
  assert.equal(q('img, script').length, 0);
  assert.ok(q('summary')[0].textContent.includes(evil));
  assert.equal(q('[data-edit="context-label"]')[0].value, evil);
  assert.ok(q('tbody tr')[0].children[1].textContent.includes(evil));
  view.showErrors([{ code: 'S-002', where: 'contexts', sentence: evil }]);
  assert.equal(q('[data-where="contexts"]')[0].getAttribute('aria-invalid'), 'true');
  const shown = q('[data-error]')[0].textContent;
  assert.ok(shown.startsWith('A required part of an item is missing.') && shown.includes('Code: S-002') && shown.includes(`Program wording: ${evil}`));
  assert.equal(q('img, script').length, 0);
  view.setForm(base(), { report: [] });
  const label = q('[data-edit="context-label"]')[0]; label.value = 'x'; fire(label, 'change');
  assert.equal(events.length, 1);
});

test('8 the module has no inline handler, no innerHTML and no browser storage', () => {
  const src = readFileSync(new URL('../src/pathway-contexts-view.js', import.meta.url), 'utf8').split('\n').filter((l) => !l.trim().startsWith('//')).join('\n');
  for (const bad of ['innerHTML', 'outerHTML', 'insertAdjacentHTML', 'localStorage', 'sessionStorage', 'onclick', 'eval(', 'fetch(']) assert.ok(!src.includes(bad), bad);
});

test('c2 each context is a card and its buttons sit in a button group (classes only; data-edit values unchanged)', () => {
  const { q } = setup();
  assert.equal(q('details.card').length, 2);
  assert.equal(q('details.card > div.actions > button[data-edit="remove-context"]').length, 2);
  assert.equal(q('div.actions > button[data-edit="add-context"]').length, 1);
  assert.deepEqual(q('details summary').map((s) => s.textContent.slice(0, 9)), ['Context 1', 'Context 2']);
});
