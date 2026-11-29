// Row F24a: the rule builder view, basics, in jsdom (not wired). Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { rulePack } from '../vendor/ccis/ccis-sdk-rules.js';
import { formFromRulePack } from '../src/rule-form.js';
import { mountRuleBasics, READ_ONLY, KEPT_NOTE, PARAMETER_NOTE, SCOPE_NOTE } from '../src/rule-form-view.js';

const ref = (id) => ({ ref: 'input', id });
const SPEC = {
  manifest: { id: 'demo.rules', name: 'Demo rules', type: 'rule-pack', version: '0.1.0', publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft' },
  class: 'data-quality', scope: { pathways: [{ type: 'pathway', id: 'demo.path', range: '0.1.0' }] },
  inputs: [{ id: 'creat', concept: 'creatinine', read: 'latest' }, { id: 'seq', concept: 'creatinine', element: 'demo.a', read: 'all' }],
  parameters: [{ id: 'gapDays', label: 'Gap', kind: 'interval', units: ['d'], enabledByDefault: false, suppliedBy: 'Local' }],
  rules: [{ id: 'r1', kind: 'missing', severity: 'info', when: { op: 'not', args: [{ op: 'is-present', args: [ref('creat')] }] }, message: { template: 'No value.' } }],
  tests: [{ id: 't1', rule: 'r1', fixture: 'f1', synthetic: true, enables: [], expect: 'fires' }],
  provenance: { origin: 'Synthetic origin', basis: 'Synthetic basis' }, sourceNote: 'Synthetic note.', 'x-demo': 1,
};
const form = () => formFromRulePack(rulePack(SPEC)).form;
const AVAIL = [{ id: 'demo.path', version: '0.1.0' }, { id: 'demo.other', version: '0.2.0' }, { id: 'demo.third', version: '0.1.0' }];
const setup = (f = form(), available = AVAIL) => {
  const dom = new JSDOM('<!doctype html><body><div id="r"></div></body>');
  const { document } = dom.window;
  const events = [];
  const view = mountRuleBasics({ document, root: document.getElementById('r'), onEdit: (e) => events.push(e) });
  view.setForm(f, { available });
  const fire = (type) => (n) => n.dispatchEvent(new dom.window.Event(type, { bubbles: true }));
  const q = (s) => [...document.querySelectorAll(s)];
  return { dom, document, events, view, change: fire('change'), click: fire('click'), q, one: (s) => document.querySelector(s) };
};
const ctl = (i, n) => `[data-edit="input"][data-index="${i}"][data-name="${n}"]`;
const par = (n) => `[data-edit="parameter"][data-index="0"][data-name="${n}"]`;

test('1 draws seven texts, scope, two inputs, one parameter and an Add select without the scoped ids', () => {
  const { q, one } = setup();
  assert.equal(q('[data-edit="text"]').length, 7);
  assert.equal(q('textarea').length, 3);
  assert.equal(one('[data-name="name"]').value, 'Demo rules');
  assert.equal(q('li[data-where^="scope."]').length, 1);
  assert.equal(q('li[data-where^="inputs."]').length, 2);
  assert.equal(q('li[data-where^="parameters."]').length, 1);
  assert.deepEqual(q('[data-edit="pick"] option').map((o) => o.value), ['demo.other', 'demo.third']);
  assert.equal(one(ctl(1, 'read')).value, 'all');
  assert.equal(one(par('units')).value, 'd');
  assert.ok(q('p').some((p) => p.textContent === SCOPE_NOTE) && q('p').some((p) => p.textContent === KEPT_NOTE));
  assert.ok(q('p').some((p) => p.textContent === 'Rules: 1, tests: 1 (edited below).'));
});

test('2 text, input and parameter edits call onEdit with the right shape and nothing else changes', () => {
  const { events, change, one } = setup();
  const t = one('[data-name="origin"]'); t.value = 'New origin'; change(t);
  const c = one(ctl(1, 'concept')); c.value = 'glucose'; change(c);
  const r = one(ctl(0, 'read')); r.value = 'count'; change(r);
  const u = one(par('units')); u.value = ' d   h '; change(u);
  const k = one(par('kind')); k.value = 'count'; change(k);
  assert.deepEqual(events, [
    { kind: 'text', name: 'origin', value: 'New origin' }, { kind: 'input', index: 1, name: 'concept', value: 'glucose' },
    { kind: 'input', index: 0, name: 'read', value: 'count' }, { kind: 'parameter', index: 0, name: 'units', value: ['d', 'h'] },
    { kind: 'parameter', index: 0, name: 'kind', value: 'count' },
  ]);
});

test('3 add and remove buttons report their kinds; Add pathway sends the selected id and nothing when none is left', () => {
  const { events, click, q, one } = setup();
  const b = (label, i = 0) => q('button').filter((x) => x.textContent === label)[i];
  click(b('Add input')); click(b('Add parameter')); click(b('Remove', 1)); click(b('Remove', 3)); click(b('Remove', 0)); click(b('Add pathway'));
  assert.deepEqual(events, [{ kind: 'add-input' }, { kind: 'add-parameter' }, { kind: 'remove-input', index: 0 }, { kind: 'remove-parameter', index: 0 }, { kind: 'remove-pathway', id: 'demo.path' }, { kind: 'add-pathway', id: 'demo.other' }]);
  const none = setup(form(), []);
  none.click(none.q('button').find((x) => x.textContent === 'Add pathway'));
  assert.equal(none.events.length, 0);
  assert.ok(one('[data-edit="pick"]'));
});

test('4 no control can set a parameter value, default or enabled state', () => {
  const { q, document } = setup();
  const names = q('[data-where^="parameters."] [data-name]').map((n) => n.getAttribute('data-name'));
  assert.deepEqual([...new Set(names)].sort(), ['id', 'kind', 'label', 'suppliedBy', 'units']);
  assert.equal(q('input').filter((n) => n.type !== 'text').length, 0);
  assert.ok(q('p').some((p) => p.textContent === PARAMETER_NOTE));
  assert.equal(document.querySelectorAll('input[type=checkbox], input[type=number]').length, 0);
});

test('5 a non-editable form disables every control and shows the sentence', () => {
  const f = formFromRulePack(rulePack({ ...SPEC, manifest: { ...SPEC.manifest, status: 'draft' } })).form;
  const { q } = setup({ ...JSON.parse(JSON.stringify(f)), editable: false });
  assert.ok(q('p').some((p) => p.textContent === READ_ONLY));
  const all = q('input, textarea, select, button');
  assert.ok(all.length > 20 && all.every((c) => c.disabled));
});

test('6 hostile strings in every field are shown as text and never become markup', () => {
  const h = '<img src=x onerror=alert(1)>';
  const f = JSON.parse(JSON.stringify(form()));
  f.text.name = h; f.inputs[0].id = h; f.parameters[0].label = h; f.scope[0].id = h; f.rules = [];
  const { q, one, document } = setup(f);
  assert.equal(document.querySelectorAll('img').length, 0);
  assert.equal(one('[data-name="name"]').value, h);
  assert.equal(one(ctl(0, 'id')).value, h);
  assert.equal(one(par('label')).value, h);
  assert.ok(q('li[data-where="scope.0"]')[0].textContent.includes(h));
});

test('7 showErrors marks text, input, parameter and form places, and a second call clears the first', () => {
  const { view, q, one } = setup();
  view.showErrors([{ code: 'S-002', where: 'text.id', sentence: 'A required member is missing.' }, { code: 'S-003', where: 'inputs.0', sentence: 'A member has the wrong type or an unacceptable value.' },
    { code: 'S-003', where: 'parameters.0', sentence: 'x.' }, { code: 'S-001', where: 'form', sentence: 'y.' }]);
  assert.equal(q('[data-error]').length, 4);
  assert.equal(one('[data-name="id"][data-edit="text"]').getAttribute('aria-invalid'), 'true');
  assert.equal(one('li[data-where="inputs.0"]').getAttribute('aria-invalid'), 'true');
  assert.equal(one('li[data-where="parameters.0"]').getAttribute('aria-invalid'), 'true');
  view.showErrors([]);
  assert.equal(q('[data-error]').length, 0);
  assert.equal(q('[aria-invalid]').length, 0);
});

test('8 clear empties the area; setForm twice leaves one set of controls', () => {
  const { view, q } = setup();
  const n = q('[data-edit]').length;
  view.setForm(form(), { available: AVAIL });
  assert.equal(q('[data-edit]').length, n);
  view.clear();
  assert.equal(q('[data-edit]').length, 0);
});
