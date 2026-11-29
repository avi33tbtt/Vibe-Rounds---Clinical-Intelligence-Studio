// Row F24c: the rule builder view, tests and coverage, in jsdom (not wired). Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { rulePack } from '../vendor/ccis/ccis-sdk-rules.js';
import { formFromRulePack } from '../src/rule-form.js';
import { testCoverage } from '../src/rule-form-tests.js';
import { mountRuleTests, COVERAGE_NOTE, FIXTURE_NOTE, NEED_RULES } from '../src/rule-form-tests-view.js';
import { READ_ONLY } from '../src/rule-form-view.js';

const ref = (id) => ({ ref: 'input', id });
const SPEC = {
  manifest: { id: 'demo.rules', name: 'Demo rules', type: 'rule-pack', version: '0.1.0', publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft' },
  class: 'data-quality', scope: { pathways: [{ type: 'pathway', id: 'demo.path', range: '0.1.0' }] },
  inputs: [{ id: 'creat', concept: 'creatinine', read: 'latest' }],
  parameters: [{ id: 'gapDays', label: 'Gap', kind: 'interval', units: ['d'], enabledByDefault: false, suppliedBy: 'Local' }, { id: 'minCount', label: 'Count', kind: 'count', enabledByDefault: false, suppliedBy: 'Local' }],
  rules: [{ id: 'r1', kind: 'missing', severity: 'info', when: { op: 'not', args: [{ op: 'is-present', args: [ref('creat')] }] }, message: { template: 'No value.' } }],
  tests: [
    { id: 't1', rule: 'r1', fixture: 'f1', synthetic: true, enables: [], expect: 'fires' },
    { id: 't2', rule: 'r1', fixture: 'f2', synthetic: true, enables: [{ parameter: 'gapDays', testOnly: true }], expect: 'does-not-fire' },
  ],
  provenance: { origin: 'Synthetic origin', basis: 'Synthetic basis' }, sourceNote: 'Synthetic note.',
};
const form = () => formFromRulePack(rulePack(SPEC)).form;
const setup = (f = form()) => {
  const dom = new JSDOM('<!doctype html><body><div id="r"></div></body>');
  const { document } = dom.window;
  const events = [];
  const view = mountRuleTests({ document, root: document.getElementById('r'), onEdit: (e) => events.push(e) });
  view.setForm(f, { coverage: testCoverage(f) });
  const fire = (type) => (n) => n.dispatchEvent(new dom.window.Event(type, { bubbles: true }));
  const q = (s) => [...document.querySelectorAll(s)];
  return { document, events, view, change: fire('change'), click: fire('click'), q, one: (s) => document.querySelector(s) };
};
const rowOf = (t, i) => t.one(`li[data-where="tests.${i}"]`);

test('1 draws two tests with selects, one checkbox per parameter and the coverage lines', () => {
  const t = setup();
  assert.equal(t.q('li[data-where^="tests."]').length, 2);
  const boxes = rowOf(t, 1).querySelectorAll('input[type="checkbox"]');
  assert.deepEqual([...boxes].map((b) => [b.getAttribute('data-parameter'), b.checked]), [['gapDays', true], ['minCount', false]]);
  assert.equal(rowOf(t, 0).querySelector('select[data-name="expect"]').value, 'fires');
  assert.equal(t.q('input[type="number"]').length, 0);
  assert.equal(t.document.body.textContent.includes(FIXTURE_NOTE), true);
  assert.equal(t.document.body.textContent.includes(COVERAGE_NOTE), true);
});

test('2 id, rule, fixture and expect edits report the right shape', () => {
  const t = setup();
  const id = rowOf(t, 0).querySelector('input[data-name="id"]'); id.value = 't9'; t.change(id);
  const fx = rowOf(t, 0).querySelector('input[data-name="fixture"]'); fx.value = 'fx'; t.change(fx);
  const ex = rowOf(t, 1).querySelector('select[data-name="expect"]'); ex.value = 'not-evaluated'; t.change(ex);
  assert.deepEqual(t.events, [{ kind: 'test', index: 0, name: 'id', value: 't9' }, { kind: 'test', index: 0, name: 'fixture', value: 'fx' },
    { kind: 'test', index: 1, name: 'expect', value: 'not-evaluated' }]);
});

test('3 ticking a parameter reports test-enables with the full checked list', () => {
  const t = setup();
  const boxes = rowOf(t, 1).querySelectorAll('input[type="checkbox"]');
  boxes[1].checked = true; t.change(boxes[1]);
  boxes[0].checked = false; t.change(boxes[0]);
  assert.deepEqual(t.events, [{ kind: 'test-enables', index: 1, parameters: ['gapDays', 'minCount'] }, { kind: 'test-enables', index: 1, parameters: ['minCount'] }]);
});

test('4 add and remove report their kinds; Add test hides at 60 and disables with no rules', () => {
  const t = setup();
  t.click(rowOf(t, 1).querySelector('button[data-edit="remove-test"]'));
  t.click(t.one('button[data-edit="add-test"]'));
  assert.deepEqual(t.events, [{ kind: 'remove-test', index: 1 }, { kind: 'add-test', rule: 'r1' }]);
  const f = form();
  const many = { ...f, tests: Array.from({ length: 60 }, (_, i) => ({ ...f.tests[0], id: `t${i}` })) };
  assert.equal(setup(many).one('button[data-edit="add-test"]'), null);
  const none = setup({ ...f, rules: [], tests: [] });
  assert.equal(none.one('button[data-edit="add-test"]').disabled, true);
  assert.equal(none.document.body.textContent.includes(NEED_RULES), true);
});

test('5 coverage shows Covered and Missing words as given; no control changes it', () => {
  const f = form();
  const dom = setup(f);
  const lines = dom.q('ul')[1].querySelectorAll('li');
  assert.equal(lines.length, 1);
  assert.equal(lines[0].textContent, 'r1: Missing: not-evaluated');
  const t = setup(f);
  t.view.setForm(f, { coverage: [{ rule: 'r1', missing: [] }, { rule: 'r2', missing: ['fires'] }] });
  assert.deepEqual(t.q('ul')[1] ? [...t.q('ul')[1].querySelectorAll('li')].map((l) => l.textContent) : [], ['r1: Covered.', 'r2: Missing: fires']);
  assert.equal(t.events.length, 0);
});

test('6 hostile strings never become markup', () => {
  const evil = '<img src=x onerror=alert(1)>';
  const f = form();
  const hostile = { ...f, tests: [{ ...f.tests[0], id: evil, fixture: evil, rule: evil }] };
  const t = setup(hostile);
  assert.equal(t.q('img').length, 0);
  assert.equal(rowOf(t, 0).querySelector('input[data-name="fixture"]').value, evil);
  assert.equal(rowOf(t, 0).querySelector('select[data-name="rule"]').value, evil);
  assert.equal(rowOf(t, 0).querySelector('input[data-name="id"]').value, evil);
});

test('7 a non-editable form disables controls and shows the sentence', () => {
  const t = setup({ ...form(), editable: false });
  assert.equal(t.document.body.textContent.includes(READ_ONLY), true);
  assert.equal(t.q('input, select, textarea, button').every((n) => n.disabled), true);
});

test('8 showErrors marks tests.0 and form; a second call clears; clear empties; setForm twice leaves one set', () => {
  const t = setup();
  t.view.showErrors([{ code: 'R-003', where: 'tests.0', sentence: 'S1.' }, { code: 'R-007', where: 'form', sentence: 'S2.' }]);
  assert.equal(rowOf(t, 0).getAttribute('aria-invalid'), 'true');
  assert.equal(t.q('[data-error]').length, 2);
  t.view.showErrors([]);
  assert.equal(t.q('[data-error]').length + t.q('[aria-invalid]').length, 0);
  t.view.setForm(form());
  assert.equal(t.q('li[data-where^="tests."]').length, 2);
  t.view.clear();
  assert.equal(t.one('[data-where="form"]').children.length, 0);
});
