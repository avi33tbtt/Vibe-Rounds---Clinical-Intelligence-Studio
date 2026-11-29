// Row F16a: pathway edit state. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { element } from '../vendor/ccis/ccis-sdk-element.js';
import { emptyMarket, publishArtefact, indexText } from '../vendor/ccis/ccis-market.js';
import { loadCatalogue } from '../src/catalogue.js';
import { newPathwayForm, setText, pickElement, pathwayFromForm } from '../src/pathway-form.js';
import { addSection } from '../src/pathway-sections.js';
import { applyPathwayEdit, latestElements, availableFor, openPathwayFromCatalogue } from '../src/pathway-state.js';

const el = (id, version = '0.1.0', tags) => JSON.parse(JSON.stringify(element({
  manifest: { id, name: 'Demo', type: 'contextual-element', version, publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft' },
  intent: { purpose: 'P.', setting: 'S.', population: 'Q.', exclusions: [], rationale: 'R.' },
  fields: [{ key: 'a', label: 'Label a', type: 'string', cardinality: { min: 0, max: 1 }, epistemic: ['absent'], sourceClasses: ['imported'], ...(tags ? { contexts: tags } : {}) }],
  provenance: { origin: 'O', basis: 'B' },
})));
const A1 = el('demo.a', '0.1.0'), A2 = el('demo.a', '0.10.0'), A9 = el('demo.a', '0.9.0'), B = el('demo.b', '0.1.0', ['ckd']);
const ALL = [A1, A2, A9, B];
const two = () => pickElement(pickElement(newPathwayForm(), A1).form, B).form;
const ap = (f, e) => applyPathwayEdit(f, e, ALL);

test('1 text, exclusions, rename-section and context-label apply with redraw false', () => {
  let f = ap(two(), { kind: 'text', name: 'name', value: 'N' });
  assert.deepEqual([f.ok, f.redraw, f.form.text.name], [true, false, 'N']);
  assert.deepEqual([ap(f.form, { kind: 'exclusions', value: ['x'] }).redraw, ap(f.form, { kind: 'exclusions', value: ['x'] }).ok], [false, true]);
  assert.equal(ap(f.form, { kind: 'rename-section', index: 0, value: 'R' }).redraw, false);
  const c = ap(f.form, { kind: 'add-context', tag: 'ckd' });
  assert.equal(ap(c.form, { kind: 'context-label', index: 0, value: 'L' }).redraw, false);
});

test('2 add-element picks the highest version, refuses an unknown id and a repeat', () => {
  const r = ap(newPathwayForm(), { kind: 'add-element', id: 'demo.a' });
  assert.deepEqual([r.ok, r.redraw, r.form.elements[0].range], [true, true, '0.10.0']);
  const none = ap(newPathwayForm(), { kind: 'add-element', id: 'nope' });
  assert.deepEqual([none.ok, none.code], [false, 'P-003']);
  assert.equal(ap(r.form, { kind: 'add-element', id: 'demo.a' }).code, 'P-004');
});

test('3 remove-element also cleans sections and contexts', () => {
  let f = ap(two(), { kind: 'add-context', tag: 'ckd' }).form;
  f = ap(f, { kind: 'context-element', index: 0, id: 'demo.b', on: true }).form;
  const r = ap(f, { kind: 'remove-element', id: 'demo.b' });
  assert.deepEqual([r.ok, r.redraw, r.form.contexts.length, r.form.elements.length], [true, true, 0, 1]);
  assert.ok(r.form.sections.every((s) => s.items.every((i) => i.element !== 'demo.b')));
});

test('4 every section edit applies with redraw true, and a refusal keeps code and sentence', () => {
  let f = ap(two(), { kind: 'add-section', id: 's2', label: 'S2' });
  assert.equal(f.form.sections.length, 2);
  const steps = [
    { kind: 'move-item', from: { section: 0, item: 1 }, to: { section: 1, item: 0 } },
    { kind: 'add-section-item', index: 0, name: 'core.problems' },
    { kind: 'remove-section-item', at: { section: 0, item: 1 } },
    { kind: 'move-section', index: 1, delta: -1 },
    { kind: 'rename-section', index: 0, value: 'Z' },
    { kind: 'remove-section', index: 1 },
  ];
  for (const s of steps) { const r = ap(f.form, s); assert.equal(r.ok, true, s.kind); assert.equal(r.redraw, s.kind !== 'rename-section', s.kind); f = r; }
  const bad = ap(f.form, { kind: 'add-section-item', index: 0, name: 'core.invented' });
  assert.deepEqual([bad.ok, bad.code, bad.redraw, bad.form === f.form], [false, 'P-005', false, true]);
  assert.ok(typeof bad.sentence === 'string' && !bad.sentence.includes('invented'));
});

test('5 every context edit applies; propose adds a missing context from the element tags', () => {
  let f = ap(two(), { kind: 'add-context', tag: 'diabetes' });
  assert.equal(f.redraw, true);
  f = ap(f.form, { kind: 'context-element', index: 0, id: 'demo.a', on: true });
  assert.deepEqual(f.form.contexts[0].elements, ['demo.a']);
  const p = ap(f.form, { kind: 'propose' });
  assert.deepEqual(p.form.contexts.map((c) => c.id), ['diabetes', 'ckd']);
  assert.deepEqual(p.form.contexts[1].elements, ['demo.b']);
  assert.equal(ap(p.form, { kind: 'remove-context', index: 0 }).form.contexts.length, 1);
  assert.equal(ap(f.form, { kind: 'add-context', tag: 'asthma' }).code, 'P-007');
});

test('6 an unknown kind and a null edit are refused without throwing', () => {
  const f = two();
  for (const e of [{ kind: 'zzz' }, null, undefined, {}, 'text']) {
    const r = ap(f, e);
    assert.deepEqual([r.ok, r.redraw, r.form === f], [false, false, true]);
  }
  assert.equal(applyPathwayEdit(f, { kind: 'add-element', id: 'demo.a' }, null).code, 'P-003');
});

test('7 latestElements and availableFor use numeric order; openPathwayFromCatalogue opens a pathway only', () => {
  assert.deepEqual(latestElements(ALL).map((a) => a.manifest.version), ['0.10.0', '0.1.0']);
  assert.deepEqual(availableFor(two(), [B, A9, A2]), [{ id: 'demo.a', version: '0.10.0' }, { id: 'demo.b', version: '0.1.0' }]);
  assert.deepEqual(latestElements([]), []);
  let f = newPathwayForm();
  for (const [n, v] of Object.entries({ id: 'demo.path', name: 'P', version: '0.1.0', publisherName: 'S', scope: 'S.', intendedUse: 'U.' })) f = setText(f, n, v).form;
  const path = pathwayFromForm(pickElement(f, A1).form);
  assert.equal(path.ok, true, JSON.stringify(path));
  let m = emptyMarket();
  for (const a of [A1, path.artefact]) { const r = publishArtefact({ market: m, artefact: a }); assert.ok(r.ok, JSON.stringify(r)); m = r.market; }
  const files = [{ path: 'market/index.json', text: indexText(m) }, ...Object.entries(m.files).map(([p, text]) => ({ path: `market/${p}`, text }))];
  const cat = loadCatalogue(files).catalogue;
  const open = openPathwayFromCatalogue(cat, 'demo.path@0.1.0');
  assert.deepEqual([open.ok, open.form.text.id, open.form.elements.length], [true, 'demo.path', 1]);
  assert.equal(openPathwayFromCatalogue(cat, 'demo.a@0.1.0').ok, false);
  assert.equal(openPathwayFromCatalogue(cat, 'nope').ok, false);
  assert.equal(openPathwayFromCatalogue(null, 'x').ok, false);
});

test('8 results are frozen, inputs unchanged, refusals quote no value', () => {
  const f = two(), before = JSON.stringify(f), els = JSON.stringify(ALL);
  const r = ap(f, { kind: 'add-section', id: 'x', label: 'X' });
  assert.ok(Object.isFrozen(r.form) && Object.isFrozen(r.form.sections));
  assert.ok(Object.isFrozen(availableFor(f, ALL)));
  ap(f, { kind: 'propose' }); ap(f, { kind: 'add-element', id: 'demo.a' });
  assert.equal(JSON.stringify(f), before);
  assert.equal(JSON.stringify(ALL), els);
  const bad = ap(f, { kind: 'add-context', tag: 'SECRET-TAG-9' });
  assert.ok(!JSON.stringify(bad).includes('SECRET'));
  assert.ok(!JSON.stringify(ap(f, { kind: 'add-element', id: 'SECRET-ID-9' })).includes('SECRET'));
});
