// Row F14: pathway composer model. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { element } from '../vendor/ccis/ccis-sdk-element.js';
import { pathway } from '../vendor/ccis/ccis-sdk-pathway.js';
import { STANDARD_VERSION } from '../vendor/ccis/ccis-validation-record.js';
import { validatePanel } from '../src/validate-panel.js';
import { newPathwayForm, formFromPathway, pathwayFromForm, setText, setExclusions, pickElement, removeElement, PLACEHOLDER_STAGE } from '../src/pathway-form.js';

const el = (id) => JSON.parse(JSON.stringify(element({
  manifest: { id, name: 'Demo', type: 'contextual-element', version: '0.1.0', publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft' },
  intent: { purpose: 'P.', setting: 'S.', population: 'Q.', exclusions: [], rationale: 'R.' },
  fields: [{ key: 'a', label: 'Label a', type: 'string', cardinality: { min: 0, max: 1 }, epistemic: ['absent'], sourceClasses: ['imported'] }],
  provenance: { origin: 'O', basis: 'B' },
})));
const TEXT = { id: 'demo.path', name: 'Demo path', version: '0.1.0', publisherName: 'Synthetic', scope: 'Scope.', intendedUse: 'Use.' };
const filled = () => { let f = newPathwayForm(); for (const [n, v] of Object.entries(TEXT)) f = setText(f, n, v).form; return f; };
const two = () => pickElement(pickElement(filled(), el('demo.a')).form, el('demo.b')).form;
const A = el('demo.a'), B = el('demo.b');

test('1 a new form plus two picked elements builds the hand-written pathway', () => {
  const r = pathwayFromForm(two());
  assert.equal(r.ok, true, JSON.stringify(r));
  const by = pathway({
    manifest: { id: 'demo.path', name: 'Demo path', type: 'pathway', version: '0.1.0', publisher: { name: 'Synthetic' }, standard: { version: STANDARD_VERSION }, status: 'draft' },
    scope: 'Scope.', intendedUse: 'Use.', exclusions: [],
    elements: [{ type: 'contextual-element', id: 'demo.a', range: '0.1.0' }, { type: 'contextual-element', id: 'demo.b', range: '0.1.0' }],
    stages: [PLACEHOLDER_STAGE],
    entryForm: { sections: [{ id: 'main', label: 'Main', items: [{ kind: 'element', element: 'demo.a' }, { kind: 'element', element: 'demo.b' }] }] },
  });
  assert.equal(JSON.stringify(r.artefact), JSON.stringify(by));
});

test('2 the built pathway passes all eight layers with the two elements known', () => {
  const r = pathwayFromForm(two());
  const v = validatePanel(r.artefact, { known: [A, B] });
  assert.equal(v.outcome, 'passed');
  assert.ok(v.layers.every((l) => l.outcome === 'passed'));
  assert.equal(v.compile.ok, true);
});

test('3 a second pick of the same element id, and a non-element, are refused', () => {
  const f = two();
  const again = pickElement(f, el('demo.a'));
  assert.equal(again.ok, false);
  assert.equal(again.code, 'P-004');
  assert.equal(again.form, f);
  assert.equal(pickElement(f, { manifest: { type: 'pathway', id: 'x', version: '0.1.0' } }).code, 'P-006');
  assert.equal(pickElement(f, null).code, 'P-006');
});

test('4 removeElement drops the entry and its form item and leaves the other', () => {
  const r = removeElement(two(), 'demo.a');
  assert.equal(r.ok, true);
  assert.deepEqual(r.form.elements.map((e) => e.id), ['demo.b']);
  assert.deepEqual(r.form.sections[0].items, [{ kind: 'element', element: 'demo.b' }]);
  assert.equal(removeElement(two(), 'nope').ok, false);
});

test('5 text and exclusions edits refuse a bad name or type', () => {
  const f = filled();
  assert.equal(setText(f, 'nope', 'x').code, 'P-003');
  assert.equal(setText(f, 'scope', 5).code, 'P-003');
  assert.equal(setExclusions(f, ['a', 'b']).form.exclusions.length, 2);
  assert.equal(setExclusions(f, 'a').ok, false);
  assert.equal(setExclusions(f, [1]).ok, false);
});

test('6 round trip gives identical bytes and keeps other members; a non-draft opens but is not editable', () => {
  const built = pathwayFromForm(two()).artefact;
  const withExtra = JSON.parse(JSON.stringify(built));
  withExtra['x-note'] = { keep: 'me' };
  withExtra.elements[0]['x-ref'] = 1;
  const o = formFromPathway(withExtra);
  assert.equal(o.ok, true);
  const back = pathwayFromForm(o.form);
  assert.equal(JSON.stringify(back.artefact), JSON.stringify(withExtra));
  const plain = pathwayFromForm(formFromPathway(built).form);
  assert.equal(JSON.stringify(plain.artefact), JSON.stringify(built));
  const published = JSON.parse(JSON.stringify(built));
  published.manifest.status = 'published';
  const p = formFromPathway(published);
  assert.equal(p.ok, true);
  assert.equal(p.form.editable, false);
  const r = pathwayFromForm(p.form);
  assert.equal(r.ok, false);
  assert.equal(r.errors[0].code, 'P-002');
  assert.equal(formFromPathway({ manifest: { type: 'contextual-element' } }).code, 'P-001');
});

test('7 an SDK refusal gives a sentence and a place, and never quotes the value', () => {
  const hostile = '<img src=x onerror=alert(1)>';
  const f = setText(two(), 'version', hostile).form;
  const r = pathwayFromForm(f);
  assert.equal(r.ok, false);
  assert.equal(r.errors[0].where, 'text.version');
  assert.ok(!JSON.stringify(r).includes('onerror'));
  const g = setText(two(), 'scope', '').form;
  assert.equal(pathwayFromForm(g).errors[0].where, 'text.scope');
});

test('8 deterministic, frozen, input unchanged', () => {
  const f = two();
  const before = JSON.stringify(f);
  const r1 = pathwayFromForm(f), r2 = pathwayFromForm(f);
  assert.equal(JSON.stringify(r1), JSON.stringify(r2));
  assert.ok(Object.isFrozen(f) && Object.isFrozen(f.elements) && Object.isFrozen(f.sections[0].items));
  assert.ok(Object.isFrozen(r1.artefact));
  removeElement(f, 'demo.a');
  pickElement(f, el('demo.c'));
  assert.equal(JSON.stringify(f), before);
});
