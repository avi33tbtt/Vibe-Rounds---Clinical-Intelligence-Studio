// Row F15b: the pathway composer view, sections, in jsdom (not wired). Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { element } from '../vendor/ccis/ccis-sdk-element.js';
import { newPathwayForm, pickElement } from '../src/pathway-form.js';
import { addSection, addSectionItem } from '../src/pathway-sections.js';
import { mountPathwaySections, EMPTY_NOTE } from '../src/pathway-sections-view.js';
import { READ_ONLY } from '../src/pathway-form-view.js';

const el = (id) => JSON.parse(JSON.stringify(element({
  manifest: { id, name: 'Demo', type: 'contextual-element', version: '0.1.0', publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft' },
  intent: { purpose: 'P.', setting: 'S.', population: 'Q.', exclusions: [], rationale: 'R.' },
  fields: [{ key: 'a', label: 'Label a', type: 'string', cardinality: { min: 0, max: 1 }, epistemic: ['absent'], sourceClasses: ['imported'] }],
  provenance: { origin: 'O', basis: 'B' },
})));
// main: element a, element b, section item core.problems; second: empty
const base = () => addSection(addSectionItem(pickElement(pickElement(newPathwayForm(), el('demo.a')).form, el('demo.b')).form, 0, 'core.problems').form, 'second', 'Second').form;
const setup = (form = base()) => {
  const dom = new JSDOM('<!doctype html><body><div id="r"></div></body>');
  const { document } = dom.window;
  const events = [];
  const view = mountPathwaySections({ document, root: document.getElementById('r'), onEdit: (e) => events.push(e) });
  view.setForm(form);
  const fire = (n, t) => n.dispatchEvent(new dom.window.Event(t, { bubbles: true }));
  const q = (s) => [...document.querySelectorAll(s)];
  const btn = (title, within = document) => [...within.querySelectorAll('button')].filter((b) => b.textContent === title);
  return { document, events, view, fire, q, btn };
};

test('1 draws a details per section with the right buttons', () => {
  const { q, btn } = setup();
  const [main, second] = q('details');
  assert.equal(q('details').length, 2);
  assert.equal(main.querySelectorAll('li').length, 3);
  assert.equal(btn('Move up', main).length, 2);
  assert.equal(btn('Move down', main).length, 2);
  assert.equal(btn('Remove', main).length, 1);
  assert.ok(main.querySelectorAll('li')[2].textContent.startsWith('Section item: core.problems'));
  assert.ok(second.textContent.includes(EMPTY_NOTE));
  assert.equal(btn('Move section up', main).length + btn('Move section down', second).length, 0);
});

test('2 rename, move-section and remove-section report the right shape and apply nothing', () => {
  const { q, btn, fire, events } = setup();
  const label = q('[data-edit="rename-section"]')[1]; label.value = 'New'; fire(label, 'change');
  fire(btn('Move section up')[0], 'click');
  fire(btn('Move section down')[0], 'click');
  fire(btn('Remove section')[1], 'click');
  assert.deepEqual(events, [{ kind: 'rename-section', index: 1, value: 'New' }, { kind: 'move-section', index: 1, delta: -1 }, { kind: 'move-section', index: 0, delta: 1 }, { kind: 'remove-section', index: 1 }]);
  assert.equal(label.value, 'New');
});

test('3 Up, Down and Move to section report move-item with the right to', () => {
  const { q, btn, fire, events } = setup();
  const [main] = q('details');
  fire(btn('Move up', main)[0], 'click');   // item 1 up
  fire(btn('Move down', main)[0], 'click'); // item 0 down
  const s = q('[data-edit="move-to"]')[0]; s.value = '1'; fire(s, 'change');
  assert.deepEqual(events, [
    { kind: 'move-item', from: { section: 0, item: 1 }, to: { section: 0, item: 0 } },
    { kind: 'move-item', from: { section: 0, item: 0 }, to: { section: 0, item: 1 } },
    { kind: 'move-item', from: { section: 0, item: 0 }, to: { section: 1, item: 0 } },
  ]);
  const blank = q('[data-edit="move-to"]')[1]; blank.value = ''; fire(blank, 'change');
  assert.equal(events.length, 3);
});

test('4 add-section-item reports a known name; remove-section-item reports at', () => {
  const { q, btn, fire, events } = setup();
  const s = q('[data-edit="section-name"]')[1]; s.value = 'core.allergies'; fire(s, 'change');
  fire(btn('Add section item')[1], 'click');
  fire(btn('Remove')[0], 'click');
  assert.deepEqual(events, [{ kind: 'add-section-item', index: 1, name: 'core.allergies' }, { kind: 'remove-section-item', at: { section: 0, item: 2 } }]);
});

test('5 add-section reports id and label; empty text sends nothing', () => {
  const { q, btn, fire, events } = setup();
  fire(btn('Add section')[0], 'click');
  assert.equal(events.length, 0);
  const id = q('[data-edit="new-id"]')[0]; id.value = 'third';
  fire(btn('Add section')[0], 'click');
  assert.equal(events.length, 0);
  q('[data-edit="new-label"]')[0].value = 'Third';
  fire(btn('Add section')[0], 'click');
  assert.deepEqual(events, [{ kind: 'add-section', id: 'third', label: 'Third' }]);
});

test('6 a non-editable form disables every control and shows the sentence', () => {
  const f = JSON.parse(JSON.stringify(base())); f.editable = false;
  const { q, document } = setup(f);
  assert.ok(document.body.textContent.includes(READ_ONLY));
  assert.ok(q('input, select, button').every((c) => c.disabled));
});

test('7 hostile strings appear as text, errors mark sections.1, setForm twice keeps one listener', () => {
  const evil = '<img src=x onerror=alert(1)><script>alert(2)</script>';
  const f = JSON.parse(JSON.stringify(base()));
  f.sections[0].id = evil; f.sections[0].label = evil; f.sections[0].items[0].element = evil; f.sections[0].items[2].section = evil;
  const { q, view, fire, events } = setup(f);
  assert.equal(q('img, script').length, 0);
  assert.ok(q('summary')[0].textContent.includes(evil));
  assert.equal(q('[data-edit="rename-section"]')[0].value, evil);
  view.showErrors([{ code: 'S-002', where: 'sections.1', sentence: evil }]);
  assert.equal(q('details')[1].getAttribute('aria-invalid'), 'true');
  const shown = q('[data-error]')[0].textContent;
  assert.ok(shown.startsWith('A required part of an item is missing.') && shown.includes('Code: S-002') && shown.includes(`Program wording: ${evil}`));
  assert.equal(q('img, script').length, 0);
  view.setForm(base());
  const label = q('[data-edit="rename-section"]')[0]; label.value = 'x'; fire(label, 'change');
  assert.equal(events.length, 1);
});

test('8 the module has no inline handler, no innerHTML and no browser storage', () => {
  const src = readFileSync(new URL('../src/pathway-sections-view.js', import.meta.url), 'utf8').split('\n').filter((l) => !l.trim().startsWith('//')).join('\n');
  for (const bad of ['innerHTML', 'outerHTML', 'insertAdjacentHTML', 'localStorage', 'sessionStorage', 'onclick', 'eval(', 'fetch(']) assert.ok(!src.includes(bad), bad);
});

test('c1 each section is a card and its items are an ordered list (class only; data-edit values unchanged)', () => {
  const { document } = setup();
  assert.equal(document.querySelectorAll('details.card').length, 2);
  assert.equal(document.querySelectorAll('ul.ordered').length, 2);
  assert.ok([...document.querySelectorAll('[data-edit]')].every((n) => /^[a-z-]+$/.test(n.getAttribute('data-edit'))));
});
