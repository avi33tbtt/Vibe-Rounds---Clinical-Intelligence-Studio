// Row F8: the element editor model. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { element } from '../vendor/ccis/ccis-sdk-element.js';
import { canonicalize } from '../vendor/ccis/ccis-compile.js';
import { newForm, formFromElement, elementFromForm, setText, setField, addField, removeField, moveField } from '../src/element-form.js';

const canon = (x) => { const c = canonicalize(x); assert.ok(c.ok, JSON.stringify(c)); return c.text; };
const baseSpec = (over = {}) => ({
  manifest: { id: 'demo.element', name: 'Demo element', type: 'contextual-element', version: '0.1.0', publisher: { name: 'Synthetic test publisher' }, standard: { version: '0.1.0' }, status: 'draft' },
  intent: { purpose: 'Demonstration.', setting: 'Any.', population: 'Synthetic.', exclusions: [], rationale: 'Demonstration only.' },
  fields: [{ key: 'demoKey', label: 'Demo label', type: 'string', cardinality: { min: 0, max: 1 }, epistemic: ['absent'], sourceClasses: ['clinician-entered'] }],
  provenance: { origin: 'Demonstration', basis: 'None' },
  ...over,
});
const filled = () => {
  let f = newForm();
  for (const [n, v] of Object.entries({ id: 'demo.element', name: 'Demo element', version: '0.1.0', publisherName: 'Synthetic test publisher', purpose: 'Demonstration.', setting: 'Any.', population: 'Synthetic.', rationale: 'Demonstration only.', origin: 'Demonstration', basis: 'None' })) f = setText(f, n, v).form;
  for (const [n, v] of Object.entries({ key: 'demoKey', label: 'Demo label', epistemic: ['absent'], sourceClasses: ['clinician-entered'] })) f = setField(f, 0, n, v).form;
  return f;
};
const errAt = (form) => { const r = elementFromForm(form); assert.equal(r.ok, false); return r.errors[0]; };

test('1 a typed form builds the same element as calling element() directly', () => {
  const r = elementFromForm(filled());
  assert.ok(r.ok, JSON.stringify(r));
  assert.equal(canon(r.artefact), canon(element(baseSpec())));
});

test('2 an element with kept members goes to a form and back byte-identical', () => {
  const rich = element(baseSpec({
    manifest: { ...baseSpec().manifest, 'x-note': { a: 1 } },
    fields: [
      { key: 'demoKey', label: 'Demo label', type: 'string', cardinality: { min: 0, max: 'unbounded' }, epistemic: ['absent'], sourceClasses: ['clinician-entered'], constraints: [], contexts: ['basic'], 'x-ui': 'wide',
        concept: { codeSystem: { id: 'local', version: '1' }, code: 'demo.concept', mapping: { status: 'mapped' } }, ownedBy: { element: 'demo.element', key: 'demoKey' } },
      { key: 'dateKey', label: 'A date', type: 'date', cardinality: { min: 0, max: 1 }, epistemic: ['absent'], sourceClasses: ['imported'], timeSemantics: 'event-time' },
      { key: 'qtyKey', label: 'A quantity', type: 'quantity', cardinality: { min: 0, max: 3 }, epistemic: ['absent'], sourceClasses: ['device'], units: ['mmol/L'], precision: { decimals: 1 } },
    ],
    modules: [{ id: 'mod', appliesWhen: 'Always.', fields: [{ key: 'modKey', label: 'Mod', type: 'boolean', cardinality: { min: 0, max: 1 }, epistemic: ['absent'], sourceClasses: ['clinician-entered'] }] }],
    relationships: [{ kind: 'part-of', from: 'dateKey', to: 'demoKey' }],
  }));
  const f = formFromElement(rich);
  assert.ok(f.ok);
  const back = elementFromForm(f.form);
  assert.ok(back.ok, JSON.stringify(back));
  assert.equal(canon(back.artefact), canon(rich));
  assert.equal(f.form.fields[0].constraints.length, 0);
});

test('3 type rules reach the user as an error with a place in the form', () => {
  let f = setField(filled(), 0, 'type', 'quantity').form;
  assert.match(errAt(f).where, /^fields\.0/);
  f = setField(setField(filled(), 0, 'type', 'date').form, 0, 'timeSemantics', '').form;
  assert.match(errAt(f).where, /^fields\.0/);
  f = setField(filled(), 0, 'type', 'code').form;
  assert.match(errAt(f).where, /^fields\.0/);
  assert.equal(errAt(setText(filled(), 'id', 'Not Valid').form).where, 'text.id');
  assert.equal(errAt(setText(filled(), 'purpose', '').form).where, 'text.purpose');
  assert.equal(elementFromForm(setField(setField(filled(), 0, 'min', '5').form, 0, 'max', '2').form).ok, true); // min above max stays with the validator
});

test('4 numbers: digits become numbers, unbounded stays, anything else is an error at the field', () => {
  const ok = elementFromForm(setField(setField(filled(), 0, 'min', '3').form, 0, 'max', 'unbounded').form);
  assert.deepEqual(ok.artefact.fields[0].cardinality, { min: 3, max: 'unbounded' });
  for (const bad of ['x', '1.5', '', '-1']) assert.equal(errAt(setField(filled(), 0, 'min', bad).form).where, 'fields.0.min', bad);
  assert.equal(errAt(setField(filled(), 0, 'max', '0').form).where, 'fields.0.max');
});

test('5 a non-draft element is not editable and builds nothing', () => {
  const published = element(baseSpec());
  const copyOf = JSON.parse(JSON.stringify(published));
  copyOf.manifest.status = 'rejected';
  const f = formFromElement(copyOf);
  assert.ok(f.ok);
  assert.equal(f.form.editable, false);
  assert.equal(errAt(f.form).code, 'E-002');
  assert.deepEqual(formFromElement({ manifest: { type: 'pathway' } }), { ok: false, code: 'E-001' });
  assert.deepEqual(formFromElement(null), { ok: false, code: 'E-001' });
});

test('6 add, remove (never below one) and move fields; unknown names or positions change nothing', () => {
  let f = filled();
  f = addField(f).form;
  f = setField(f, 1, 'key', 'second').form;
  assert.deepEqual(moveField(f, 1, -1).form.fields.map((x) => x.key), ['second', 'demoKey']);
  assert.deepEqual(removeField(f, 0).form.fields.map((x) => x.key), ['second']);
  const one = removeField(f, 0).form;
  assert.deepEqual(removeField(one, 0), { ok: false, code: 'E-003', form: one });
  for (const r of [setText(f, 'nope', 'x'), setText(f, 'id', 5), setField(f, 9, 'key', 'x'), setField(f, 0, 'nope', 'x'), setField(f, 0, 'epistemic', 'absent'), moveField(f, 0, -1), moveField(f, 0, 1.5)]) {
    assert.equal(r.ok, false);
    assert.equal(r.code, 'E-003');
    assert.equal(r.form, f);
  }
  assert.throws(() => { f.text.id = 'x'; }, TypeError);
});

test('7 hostile strings stay data and no error quotes them', () => {
  const evil = '<img src=x onerror=alert(1)> __proto__ \u202e';
  const r = elementFromForm(setText(filled(), 'purpose', evil).form);
  assert.ok(r.ok);
  assert.equal(r.artefact.intent.purpose, evil);
  assert.equal(({}).polluted, undefined);
  const bad = errAt(setText(setText(filled(), 'id', evil).form, 'name', evil).form);
  assert.equal(JSON.stringify(bad).includes('onerror'), false);
  assert.equal(bad.where, 'text.id');
});

test('8 the source has no clock, network, randomness, storage or markup writes', () => {
  const src = readFileSync(new URL('../src/element-form.js', import.meta.url), 'utf8').split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
  assert.doesNotMatch(src, /Date\.now|new Date|performance\.now|fetch\(|XMLHttpRequest|Math\.random|getRandomValues|localStorage|sessionStorage|indexedDB|innerHTML|document\./);
});
