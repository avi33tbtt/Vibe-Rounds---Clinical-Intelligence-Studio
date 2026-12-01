// Row F15a: the pathway composer view, basics, in jsdom (not wired). Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { element } from '../vendor/ccis/ccis-sdk-element.js';
import { newPathwayForm, formFromPathway, setText, pickElement, pathwayFromForm } from '../src/pathway-form.js';
import { mountPathwayBasics, READ_ONLY, KEPT_NOTE } from '../src/pathway-form-view.js';

const el = (id) => JSON.parse(JSON.stringify(element({
  manifest: { id, name: 'Demo', type: 'contextual-element', version: '0.1.0', publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft' },
  intent: { purpose: 'P.', setting: 'S.', population: 'Q.', exclusions: [], rationale: 'R.' },
  fields: [{ key: 'a', label: 'Label a', type: 'string', cardinality: { min: 0, max: 1 }, epistemic: ['absent'], sourceClasses: ['imported'] }],
  provenance: { origin: 'O', basis: 'B' },
})));
const two = () => pickElement(pickElement(newPathwayForm(), el('demo.a')).form, el('demo.b')).form;
const AVAIL = [{ id: 'demo.a', version: '0.1.0' }, { id: 'demo.b', version: '0.1.0' }, { id: 'demo.c', version: '0.2.0' }, { id: 'demo.d', version: '0.1.0' }];
const setup = (form = two(), available = AVAIL) => {
  const dom = new JSDOM('<!doctype html><body><div id="r"></div></body>');
  const { document } = dom.window;
  const events = [];
  const view = mountPathwayBasics({ document, root: document.getElementById('r'), onEdit: (e) => events.push(e) });
  view.setForm(form, { available });
  const change = (n) => n.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  const click = (n) => n.dispatchEvent(new dom.window.Event('click', { bubbles: true }));
  const q = (s) => [...document.querySelectorAll(s)];
  const byWhere = (w) => q('[data-where]').find((c) => c.getAttribute('data-where') === w);
  return { dom, document, events, view, change, click, q, byWhere };
};

test('1 draws six texts, exclusions, two elements and an Add select without the picked ids', () => {
  const { q } = setup();
  assert.equal(q('[data-edit="text"]').length, 6);
  assert.equal(q('[data-edit="exclusions"]').length, 1);
  assert.equal(q('li').length, 2);
  assert.deepEqual(q('select option').map((o) => o.value), ['demo.c', 'demo.d']);
  assert.ok(q('p').some((p) => p.textContent === 'Stages: 1 (not edited here).'));
});

test('2 a text edit and an exclusions edit report the right shape and apply nothing', () => {
  const { byWhere, change, events } = setup();
  const t = byWhere('text.name'); t.value = 'New name'; change(t);
  const x = byWhere('exclusions'); x.value = 'one\n\n two \n'; change(x);
  assert.deepEqual(events, [{ kind: 'text', name: 'name', value: 'New name' }, { kind: 'exclusions', value: ['one', ' two '] }]);
  assert.equal(byWhere('text.name').value, 'New name');
});

test('3 Remove and Add report remove-element and add-element', () => {
  const { q, click, events, change } = setup();
  click(q('button').find((b) => b.getAttribute('data-edit') === 'remove-element'));
  const s = q('select')[0]; s.value = 'demo.d'; change(s);
  click(q('button').find((b) => b.textContent === 'Add question set'));
  assert.deepEqual(events, [{ kind: 'remove-element', id: 'demo.a' }, { kind: 'add-element', id: 'demo.d' }]);
  const none = setup(two(), []);
  none.click(none.q('button').find((b) => b.textContent === 'Add question set'));
  assert.equal(none.events.length, 0);
});

test('4 a non-editable form disables controls and shows the sentence', () => {
  const art = pathwayFromForm((() => { let f = two(); for (const [n, v] of Object.entries({ id: 'demo.p', name: 'N', version: '0.1.0', publisherName: 'S', scope: 'S.', intendedUse: 'U.' })) f = setText(f, n, v).form; return f; })()).artefact;
  const pub = JSON.parse(JSON.stringify(art)); pub.manifest.status = 'published';
  const f = formFromPathway(pub).form;
  const { q, document } = setup(f);
  assert.ok(q('p').some((p) => p.textContent === READ_ONLY));
  assert.ok(q('input, textarea, select, button').every((c) => c.disabled));
  assert.ok(q('p').some((p) => p.textContent === KEPT_NOTE) || Object.keys(f.kept.root).length === 0);
  assert.ok(document.body.textContent.includes(READ_ONLY));
});

test('5 showErrors marks text.id, elements.1 and form, and clears the earlier ones', () => {
  const { view, q, byWhere } = setup();
  view.showErrors([{ code: 'S-002', where: 'text.id', sentence: 'Fixed one.' }, { code: 'S-003', where: 'elements.1', sentence: 'Fixed two.' }, { code: 'P-001', where: 'form', sentence: 'Fixed three.' }]);
  assert.equal(byWhere('text.id').getAttribute('aria-invalid'), 'true');
  assert.equal(byWhere('elements.1').getAttribute('aria-invalid'), 'true');
  assert.equal(q('[data-error]').length, 3);
  assert.ok(byWhere('text.id').nextElementSibling.textContent.startsWith('A required part of an item is missing.'));
  assert.ok(byWhere('text.id').nextElementSibling.textContent.includes('Code: S-002'));
  view.showErrors([]);
  assert.equal(q('[data-error]').length, 0);
  assert.equal(q('[aria-invalid]').length, 0);
});

test('6 hostile strings appear as text and create no element', () => {
  const evil = '<img src=x onerror=alert(1)><script>alert(2)</script>';
  let f = two();
  for (const n of ['id', 'name', 'version', 'publisherName', 'scope', 'intendedUse']) f = setText(f, n, evil).form;
  const c = JSON.parse(JSON.stringify(f)); c.elements[0].id = evil; c.elements[0].range = evil; c.exclusions = [evil];
  const { q, view } = setup(c, [{ id: 'demo.z', version: evil }]);
  view.showErrors([{ code: 'X', where: 'text.id', sentence: evil }]);
  assert.equal(q('img, script').length, 0);
  assert.ok(q('li')[0].textContent.includes(evil));
  const shown = q('[data-error]')[0].textContent; // an unknown code gets the general sentence; the stored wording and code stay in Details
  assert.ok(shown.startsWith('Something stopped this step.') && shown.includes('Code: X') && shown.includes(`Program wording: ${evil}`));
  assert.ok(q('option').some((o) => o.textContent.includes(evil)));
});

test('7 setForm twice replaces the controls and keeps one listener', () => {
  const { view, q, events, change, byWhere } = setup();
  view.setForm(newPathwayForm(), { available: AVAIL });
  assert.equal(q('li').length, 0);
  assert.equal(q('[data-edit="text"]').length, 6);
  const t = byWhere('text.id'); t.value = 'x'; change(t);
  assert.equal(events.length, 1);
  view.clear();
  assert.equal(q('[data-edit]').length, 0);
});

test('8 the module has no inline handler, no innerHTML and no browser storage', () => {
  const src = readFileSync(new URL('../src/pathway-form-view.js', import.meta.url), 'utf8').split('\n').filter((l) => !l.trim().startsWith('//')).join('\n');
  for (const bad of ['innerHTML', 'outerHTML', 'insertAdjacentHTML', 'localStorage', 'sessionStorage', 'setAttribute(\'on', 'onclick', 'eval(', 'fetch(']) assert.ok(!src.includes(bad), bad);
});
