// Row F25b: the rule tester view in jsdom (not wired). Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { rulePack } from '../vendor/ccis/ccis-sdk-rules.js';
import { formFromRulePack } from '../src/rule-form.js';
import { mountRuleTester, parseSample, TESTER_SENTENCES, MAX_SAMPLE_CHARS } from '../src/rule-tester-view.js';

const ref = (id) => ({ ref: 'input', id });
const SPEC = {
  manifest: { id: 'demo.rules', name: 'Demo rules', type: 'rule-pack', version: '0.1.0', publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft' },
  class: 'data-quality', scope: { pathways: [{ type: 'pathway', id: 'demo.path', range: '0.1.0' }] },
  inputs: [{ id: 'a', concept: 'demo.a', read: 'latest' }],
  parameters: [],
  rules: [{ id: 'rMissing', kind: 'missing', severity: 'info', when: { op: 'not', args: [{ op: 'is-present', args: [ref('a')] }] }, message: { template: 'No {concept}' } }],
  tests: [{ id: 't1', rule: 'rMissing', fixture: 'f1', synthetic: true, enables: [], expect: 'fires' }],
  provenance: { origin: 'Synthetic origin', basis: 'Synthetic basis' }, sourceNote: 'Synthetic note.',
};
const form = () => formFromRulePack(rulePack(SPEC)).form;
const EMPTY = JSON.stringify({ contextForm: 'ccis-context/1', observations: [] });
const AS_OF = '2026-02-01T00:00:00Z';
const tick = () => new Promise((r) => setTimeout(r, 0));

const setup = (run) => {
  const dom = new JSDOM('<!doctype html><body><div id="r"></div></body>');
  const { document } = dom.window;
  const root = document.getElementById('r');
  const calls = [];
  const opts = { document, root, getForm: form };
  if (run) opts.run = (a) => { calls.push(a); return run(a); };
  const view = mountRuleTester(opts);
  const pick = async (text) => {
    const input = root.querySelector('input[type="file"]');
    Object.defineProperty(input, 'files', { value: [{ text: async () => text }], configurable: true });
    input.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
    await tick();
  };
  const when = (v) => { root.querySelector('input[type="text"]').value = v; };
  const go = () => root.querySelector('button').dispatchEvent(new dom.window.Event('click', { bubbles: true }));
  return { dom, document, root, view, calls, pick, when, go, text: () => root.textContent };
};

test('1 draws the three controls and the two fixed lines', () => {
  const t = setup();
  assert.equal(t.root.querySelectorAll('input[type="file"], input[type="text"], button').length, 3);
  assert.equal(t.text().includes(TESTER_SENTENCES.prompt), true);
  assert.equal(t.text().includes(TESTER_SENTENCES.sample), true);
});

test('2 parseSample gives the right sentence or the object', () => {
  assert.equal(parseSample('x'.repeat(MAX_SAMPLE_CHARS + 1)).sentence, TESTER_SENTENCES.tooLarge);
  assert.equal(parseSample('{nope').sentence, TESTER_SENTENCES.notJson);
  assert.equal(parseSample('[]').sentence, TESTER_SENTENCES.notObject);
  assert.equal(parseSample('"s"').sentence, TESTER_SENTENCES.notObject);
  assert.equal(parseSample(5).sentence, TESTER_SENTENCES.read);
  assert.deepEqual(parseSample('{"a":1}'), { ok: true, context: { a: 1 } });
});

test('3 Run before a sample says so and calls nothing', () => {
  const t = setup(() => ({ ok: true, packChecksum: 'c', asOf: AS_OF, rows: [], prompts: [] }));
  t.go();
  assert.equal(t.text().includes(TESTER_SENTENCES.pick), true);
  assert.equal(t.calls.length, 0);
});

test('4 Run calls run once with the form, the parsed context and the typed time', async () => {
  const t = setup(() => ({ ok: true, packChecksum: 'c', asOf: AS_OF, rows: [], prompts: [] }));
  await t.pick(EMPTY); t.when(AS_OF); t.go();
  assert.equal(t.calls.length, 1);
  assert.deepEqual(t.calls[0].context, JSON.parse(EMPTY));
  assert.equal(t.calls[0].asOf, AS_OF);
  assert.equal(t.calls[0].form.rules.length, 1);
});

test('5 a refusal is shown as its sentence with no table', async () => {
  const t = setup(() => ({ ok: false, sentence: 'Refused here.' }));
  await t.pick(EMPTY); t.go();
  assert.equal(t.text().includes('Refused here.'), true);
  assert.equal(t.root.querySelectorAll('table').length, 0);
});

test('6 a real result draws one row per rule with outcome, message and checksum line', async () => {
  const t = setup();
  await t.pick(EMPTY); t.when(AS_OF); t.go();
  const cells = [...t.root.querySelectorAll('ul.results li')].map((li) => [...li.children].map((c) => c.textContent.trim()));
  assert.deepEqual(cells, [['! Fired', 'rMissing', 'info: No demo.a ()']]);
  assert.equal(t.root.querySelectorAll('table').length, 0);
  assert.match(t.text(), /Record checks fingerprint \S+ at 2026-02-01T00:00:00Z/);
  assert.equal(t.text().includes('Prompts: 1'), true);
});

test('7 hostile strings never become markup', async () => {
  const evil = '<img src=x onerror=alert(1)>';
  const t = setup(() => ({ ok: true, packChecksum: evil, asOf: evil, rows: [{ rule: evil, outcome: 'fired', message: evil, severity: evil, recordRefs: [evil] }], prompts: [] }));
  await t.pick(EMPTY); t.go();
  assert.equal(t.root.querySelectorAll('img').length, 0);
  assert.equal(t.text().includes(evil), true);
  const bad = setup(() => ({ ok: false, sentence: evil }));
  await bad.pick(EMPTY); bad.go();
  assert.equal(bad.root.querySelectorAll('img').length, 0);
});

test('8 a late read is dropped, setEnabled disables, clear empties, mounting twice leaves one set', async () => {
  const t = setup(() => ({ ok: true, packChecksum: 'c', asOf: AS_OF, rows: [], prompts: [] }));
  const input = t.root.querySelector('input[type="file"]');
  let release;
  Object.defineProperty(input, 'files', { value: [{ text: () => new Promise((r) => { release = r; }) }], configurable: true });
  input.dispatchEvent(new t.dom.window.Event('change', { bubbles: true }));
  t.view.clear();
  release(EMPTY); await tick();
  t.go();
  assert.equal(t.calls.length, 0);
  assert.equal(t.text().includes(TESTER_SENTENCES.pick), true);
  t.view.setEnabled(false);
  assert.equal([...t.root.querySelectorAll('input, button')].every((n) => n.disabled), true);
  t.view.clear();
  assert.equal(t.root.querySelector('table'), null);
  mountRuleTester({ document: t.document, root: t.root, getForm: form });
  assert.equal(t.root.querySelectorAll('input[type="file"]').length, 1);
});

test('d3 each outcome is a badge with icon and word; an unknown outcome is shown as stored', async () => {
  const rows = [{ rule: 'a', outcome: 'fired', message: 'm', severity: 'info', recordRefs: [] }, { rule: 'b', outcome: 'did-not-fire' }, { rule: 'c', outcome: 'not-evaluated' }, { rule: 'd', outcome: 'odd\u0000x' }];
  const t = setup(() => ({ ok: true, packChecksum: 'x', asOf: 'y', rows, prompts: [] }));
  await t.pick(EMPTY); t.go();
  const b = [...t.root.querySelectorAll('ul.results li .badge')];
  assert.deepEqual(b.map((x) => x.textContent), ['! Fired', '\u2713 Did not fire', '\u2013 Not evaluated', '? odd x']);
  assert.deepEqual(b.map((x) => x.className), ['badge badge-warn', 'badge badge-ok', 'badge badge-info', 'badge']);
});
