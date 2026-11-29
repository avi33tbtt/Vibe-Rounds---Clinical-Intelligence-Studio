// Row F11: the concept picker model and view (jsdom, not wired). Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { element } from '../vendor/ccis/ccis-sdk-element.js';
import { newForm, setText, setField, elementFromForm, formFromElement } from '../src/element-form.js';
import { loadConceptPackage, bindingFor, setConcept, conceptOf, mountConceptPicker, PICKER_SENTENCES, MAX_PACKAGE_CHARS } from '../src/concept-picker.js';

const pkgDoc = (over = {}) => ({
  manifest: { id: 'demo.local-terms', name: 'Demo terms', type: 'terminology-package', version: '0.1.0', publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft' },
  codeSystem: { id: 'local', version: '0.1.0' },
  concepts: [{ key: 'glucose', display: 'Glucose', category: 'test' }, { key: 'creatinine', display: 'Creatinine', category: 'test' }, { key: 'old-thing', display: 'Old thing', category: 'test', deprecated: true, replacedBy: 'glucose' }],
  provenance: { origin: 'Synthetic', basis: 'Demo' },
  ...over,
});
const pkgText = (over) => JSON.stringify(pkgDoc(over));
const pkg = () => loadConceptPackage(pkgText()).pkg;
const form = () => {
  let f = newForm();
  for (const [n, v] of Object.entries({ id: 'demo.element', name: 'Demo', version: '0.1.0', publisherName: 'Synthetic', purpose: 'P.', setting: 'S.', population: 'Q.', rationale: 'R.', origin: 'O', basis: 'B' })) f = setText(f, n, v).form;
  for (const [n, v] of [['key', 'demoKey'], ['label', 'Demo label'], ['epistemic', ['absent']], ['sourceClasses', ['clinician-entered']]]) f = setField(f, 0, n, v).form;
  return f;
};
const dom = () => new JSDOM('<div id="r"></div>');

test('1 a good package loads and lists its concepts sorted by key', () => {
  const r = loadConceptPackage(pkgText());
  assert.ok(r.ok, JSON.stringify(r));
  assert.deepEqual(r.pkg.concepts.map((k) => k.key), ['creatinine', 'glucose', 'old-thing']);
  assert.equal(r.pkg.system.version, '0.1.0');
  assert.equal(Object.isFrozen(r.pkg), true);
});

test('2 refusals use fixed sentences and never echo the file', () => {
  const secret = 'SECRET-CONTENT';
  const cases = [
    [secret, PICKER_SENTENCES.notPackage],
    [5, PICKER_SENTENCES.notPackage],
    [JSON.stringify({ manifest: { type: 'contextual-element' }, concepts: [], note: secret }), PICKER_SENTENCES.notPackage],
    [pkgText({ codeSystem: { id: 'other', version: '1' } }), PICKER_SENTENCES.notLocal],
    [pkgText({ concepts: [{ key: 'Bad Key', display: secret }] }), PICKER_SENTENCES.failed],
    ['x'.repeat(MAX_PACKAGE_CHARS + 1), PICKER_SENTENCES.tooLarge],
  ];
  for (const [text, sentence] of cases) {
    const r = loadConceptPackage(text);
    assert.deepEqual(r, { ok: false, sentence });
    assert.ok(!r.sentence.includes(secret));
  }
});

test('3 bindingFor gives the local binding; unknown and deprecated give null', () => {
  assert.deepEqual(bindingFor(pkg(), 'glucose'), { codeSystem: { id: 'local', version: '0.1.0' }, code: 'glucose', mapping: { status: 'mapped' } });
  assert.equal(bindingFor(pkg(), 'old-thing'), null);
  assert.equal(bindingFor(pkg(), 'nope'), null);
  assert.equal(bindingFor(null, 'glucose'), null);
});

test('4 setConcept returns a new frozen form and leaves the old one unchanged', () => {
  const f = form();
  const r = setConcept(f, 0, 'glucose', pkg());
  assert.ok(r.ok);
  assert.notEqual(r.form, f);
  assert.equal(conceptOf(r.form, 0), 'glucose');
  assert.equal(conceptOf(f, 0), null);
  assert.equal(Object.isFrozen(r.form.fields[0].kept), true);
});

test('5 clearing works; a bad index, a non-draft form and a bad key are refused', () => {
  const set = setConcept(form(), 0, 'glucose', pkg()).form;
  assert.equal(conceptOf(setConcept(set, 0, '', pkg()).form, 0), null);
  assert.deepEqual(setConcept(form(), 3, 'glucose', pkg()), { ok: false, sentence: PICKER_SENTENCES.badField });
  assert.deepEqual(setConcept({ ...form(), editable: false }, 0, 'glucose', pkg()), { ok: false, sentence: PICKER_SENTENCES.notEditable });
  assert.deepEqual(setConcept(form(), 0, 'old-thing', pkg()), { ok: false, sentence: PICKER_SENTENCES.badConcept });
});

test('6 the form with a concept builds, and the built field carries the binding', () => {
  const r = elementFromForm(setConcept(form(), 0, 'creatinine', pkg()).form);
  assert.ok(r.ok, JSON.stringify(r));
  assert.deepEqual(r.artefact.fields[0].concept, { codeSystem: { id: 'local', version: '0.1.0' }, code: 'creatinine', mapping: { status: 'mapped' } });
});

test('7 the view lists concepts as text, disables deprecated, reports a pick and loads a file', async () => {
  const d = dom();
  const { document } = d.window;
  const picks = [];
  const states = [];
  const hostile = '<img src=x onerror=alert(1)>';
  const v = mountConceptPicker({ document, root: document.getElementById('r'), onPick: (k) => picks.push(k), onState: (s) => states.push(s) });
  // The view must stay safe even if a package object carried markup, so it is given one directly.
  v.setPackage({ id: 'demo.local-terms', version: '0.1.0', system: { id: 'local', version: '0.1.0' }, concepts: [{ key: 'glucose', display: hostile, category: 'test', deprecated: false }, { key: 'old-thing', display: 'Old', category: 'test', deprecated: true }] });
  const opts = [...document.querySelectorAll('option')];
  assert.equal(opts.length, 3);
  assert.equal(opts.find((o) => o.value === 'old-thing').disabled, true);
  assert.equal(document.querySelectorAll('img').length, 0);
  const select = document.querySelector('select');
  select.value = 'glucose';
  select.dispatchEvent(new d.window.Event('change'));
  assert.deepEqual(picks, ['glucose']);
  const input = document.querySelector('input[type="file"]');
  Object.defineProperty(input, 'files', { value: [{ text: async () => pkgText() }], configurable: true });
  input.dispatchEvent(new d.window.Event('change'));
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(states.at(-1).package.concepts.length, 3);
  Object.defineProperty(input, 'files', { value: [{ text: async () => hostile }], configurable: true });
  input.dispatchEvent(new d.window.Event('change'));
  await new Promise((r) => setTimeout(r, 20));
  assert.match(document.querySelector('p').textContent, /The loaded package was not changed\.$/);
  assert.equal(document.querySelectorAll('img').length, 0);
  assert.ok(!document.querySelector('p').textContent.includes('onerror'));
});

test('8 an element with a concept opens with it selected and a round trip keeps it', () => {
  const binding = { codeSystem: { id: 'local', version: '0.1.0' }, code: 'glucose', mapping: { status: 'mapped' } };
  const a = JSON.parse(JSON.stringify(element({
    manifest: { id: 'demo.element', name: 'Demo', type: 'contextual-element', version: '0.1.0', publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft' },
    intent: { purpose: 'P.', setting: 'S.', population: 'Q.', exclusions: [], rationale: 'R.' },
    fields: [{ key: 'demoKey', label: 'Demo label', type: 'string', cardinality: { min: 0, max: 1 }, epistemic: ['absent'], sourceClasses: ['imported'], concept: binding }],
    provenance: { origin: 'O', basis: 'B' },
  })));
  const f = formFromElement(a).form;
  assert.equal(conceptOf(f, 0), 'glucose');
  const d = dom();
  const v = mountConceptPicker({ document: d.window.document, root: d.window.document.getElementById('r') });
  v.setPackage(pkg());
  v.setSelected(conceptOf(f, 0));
  assert.equal(d.window.document.querySelector('select').value, 'glucose');
  assert.deepEqual(elementFromForm(f).artefact.fields[0].concept, binding);
});
