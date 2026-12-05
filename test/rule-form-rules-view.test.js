// Row F24b: the rule builder view, rules, in jsdom (not wired). Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { rulePack } from '../vendor/ccis/ccis-sdk-rules.js';
import { formFromRulePack } from '../src/rule-form.js';
import { addRule } from '../src/rule-form-rules.js';
import { mountRuleList, KEPT_RULE, NEED_INPUTS, RULE_NOTE } from '../src/rule-form-rules-view.js';
import { READ_ONLY } from '../src/rule-form-view.js';

const ref = (id) => ({ ref: 'input', id });
const SPEC = {
  manifest: { id: 'demo.rules', name: 'Demo rules', type: 'rule-pack', version: '0.1.0', publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft' },
  class: 'data-quality', scope: { pathways: [{ type: 'pathway', id: 'demo.path', range: '0.1.0' }] },
  inputs: [{ id: 'creat', concept: 'creatinine', read: 'latest' }, { id: 'seq', concept: 'creatinine', element: 'demo.a', read: 'all' }],
  parameters: [],
  rules: [
    { id: 'r1', kind: 'missing', severity: 'info', when: { op: 'not', args: [{ op: 'is-present', args: [ref('creat')] }] }, message: { template: 'No value.' } },
    { id: 'r2', kind: 'conflicting', severity: 'attention', when: { op: 'ne', args: [ref('creat'), ref('seq')] }, message: { template: 'Differ.' } },
  ],
  tests: [{ id: 't1', rule: 'r1', fixture: 'f1', synthetic: true, enables: [], expect: 'fires' }], provenance: { origin: 'Synthetic origin', basis: 'Synthetic basis' }, sourceNote: 'Synthetic note.',
};
const form = () => formFromRulePack(rulePack(SPEC)).form;
const setup = (f = form()) => {
  const dom = new JSDOM('<!doctype html><body><div id="r"></div></body>');
  const { document } = dom.window;
  const events = [];
  const view = mountRuleList({ document, root: document.getElementById('r'), onEdit: (e) => events.push(e) });
  view.setForm(f);
  const fire = (type) => (n) => n.dispatchEvent(new dom.window.Event(type, { bubbles: true }));
  const q = (s) => [...document.querySelectorAll(s)];
  return { document, events, view, change: fire('change'), click: fire('click'), q, one: (s) => document.querySelector(s) };
};
const rowOf = (t, i) => t.one(`li[data-where="rules.${i}"]`);

test('1 draws a missing and a conflicting rule with one and two input selects', () => {
  const t = setup();
  assert.equal(t.q('li[data-where^="rules."]').length, 2);
  assert.equal(rowOf(t, 0).querySelectorAll('select[data-edit="rule-input"]').length, 1);
  const two = rowOf(t, 1).querySelectorAll('select[data-edit="rule-input"]');
  assert.equal(two.length, 2);
  assert.deepEqual([...two[0].options].map((o) => o.value), ['creat', 'seq']);
  assert.equal(t.document.body.textContent.includes(RULE_NOTE), true);
  assert.equal(t.q('input[type="number"], input[type="checkbox"]').length, 0);
});

test('2 id, severity and template edits report the right shape', () => {
  const t = setup();
  const id = rowOf(t, 0).querySelector('input[data-name="id"]'); id.value = 'r9'; t.change(id);
  const sev = rowOf(t, 0).querySelector('select[data-name="severity"]'); sev.value = 'attention'; t.change(sev);
  const tpl = rowOf(t, 1).querySelector('textarea'); tpl.value = 'New text'; t.change(tpl);
  assert.deepEqual(t.events, [
    { kind: 'rule', index: 0, name: 'id', value: 'r9' },
    { kind: 'rule', index: 0, name: 'severity', value: 'attention' },
    { kind: 'rule', index: 1, name: 'template', value: 'New text' }]);
});

test('3 changing an input select reports rule-inputs with the full list', () => {
  const t = setup();
  const sel = rowOf(t, 1).querySelectorAll('select[data-edit="rule-input"]');
  sel[1].value = 'creat'; t.change(sel[1]);
  assert.deepEqual(t.events, [{ kind: 'rule-inputs', index: 1, inputs: ['creat', 'creat'] }]);
});

test('4 add and remove report their kinds; Add rule hides at 20 and disables with no inputs', () => {
  const t = setup();
  t.click(rowOf(t, 1).querySelector('button[data-edit="remove-rule"]'));
  t.click(t.one('button[data-edit="add-rule"]'));
  const kind = t.one('select[data-edit="pick-kind"]'); kind.value = 'conflicting'; t.click(t.one('button[data-edit="add-rule"]'));
  assert.deepEqual(t.events, [{ kind: 'remove-rule', index: 1 }, { kind: 'add-rule', ruleKind: 'missing', inputs: ['creat'] },
    { kind: 'add-rule', ruleKind: 'conflicting', inputs: ['creat', 'seq'] }]);
  let f = form();
  while (f.rules.length < 20) f = addRule(f, 'missing', ['creat']).form;
  assert.equal(setup(f).one('button[data-edit="add-rule"]'), null);
  const none = setup({ ...form(), inputs: [] });
  assert.equal(none.one('button[data-edit="add-rule"]').disabled, true);
  assert.equal(none.document.body.textContent.includes(NEED_INPUTS), true);
});

test('5 an other-shaped rule shows the kept line and only Remove', () => {
  const f = form();
  const odd = { ...f, rules: [{ id: 'x', kind: 'missing', severity: 'info', when: { op: 'is-present', args: [ref('creat')] }, message: { template: 'T' } }] };
  const t = setup(odd);
  const row = rowOf(t, 0);
  assert.equal(row.textContent.includes(KEPT_RULE), true);
  assert.deepEqual([...row.querySelectorAll('input, select, textarea, button')].map((n) => n.tagName), ['BUTTON']);
});

test('6 hostile strings never become markup', () => {
  const evil = '<img src=x onerror=alert(1)>';
  const f = form();
  const hostile = { ...f, inputs: [{ ...f.inputs[0], id: evil }], rules: [{ ...f.rules[0], id: evil, message: { template: evil },
    when: { op: 'not', args: [{ op: 'is-present', args: [ref(evil)] }] } }] };
  const t = setup(hostile);
  assert.equal(t.q('img').length, 0);
  assert.equal(rowOf(t, 0).querySelector('input[data-name="id"]').value, evil);
  assert.equal(rowOf(t, 0).querySelector('textarea').value, evil);
  assert.equal(rowOf(t, 0).querySelector('select[data-edit="rule-input"]').value, evil);
});

test('7 a non-editable form disables controls and shows the sentence', () => {
  const t = setup({ ...form(), editable: false });
  assert.equal(t.document.body.textContent.includes(READ_ONLY), true);
  assert.equal(t.q('input, select, textarea, button').every((n) => n.disabled), true);
});

test('8 showErrors marks rules.0 and form; a second call clears; clear empties; setForm twice leaves one set', () => {
  const t = setup();
  t.view.showErrors([{ code: 'R-003', where: 'rules.0', sentence: 'S1.' }, { code: 'R-007', where: 'form', sentence: 'S2.' }]);
  assert.equal(rowOf(t, 0).getAttribute('aria-invalid'), 'true');
  assert.equal(t.q('[data-error]').length, 2);
  t.view.showErrors([]);
  assert.equal(t.q('[data-error]').length, 0);
  assert.equal(t.q('[aria-invalid]').length, 0);
  t.view.setForm(form());
  assert.equal(t.q('li[data-where^="rules."]').length, 2);
  t.view.clear();
  assert.equal(t.one('[data-where="form"]').children.length, 0);
});

test('d2 each rule shows its plain sentence first; a kept rule shows the general sentence; the edit controls are unchanged', () => {
  const { document } = setup();
  const s = [...document.querySelectorAll('li > p.rule-sentence')].map((p) => p.textContent);
  assert.deepEqual(s, ['If creat is missing from the record, show an information note.', 'If creat and seq disagree in the record, show an attention note.']);
  assert.ok([...document.querySelectorAll('li')].every((li) => li.firstChild.classList.contains('rule-sentence')));
  assert.ok(document.querySelector('[data-edit="rule"][data-name="template"]'));
});

test('d2 the sentence follows an edit and hostile text in an input id stays text', () => {
  const f = form();
  const hostile = { ...f, inputs: [{ id: '<b>x</b>', concept: 'c', read: 'latest' }], rules: [{ id: 'r', kind: 'missing', severity: 'info', when: { op: 'not', args: [{ op: 'is-present', args: [ref('<b>x</b>')] }] }, message: { template: 't' } }] };
  const { document } = setup(hostile);
  assert.equal(document.querySelectorAll('li b').length, 0);
  assert.ok(document.querySelector('p.rule-sentence').textContent.includes('<b>x</b>'));
});
