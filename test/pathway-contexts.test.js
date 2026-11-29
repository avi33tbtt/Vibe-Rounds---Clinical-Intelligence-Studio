// Row F14a: pathway contexts in the composer model. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { element } from '../vendor/ccis/ccis-sdk-element.js';
import { validatePanel } from '../src/validate-panel.js';
import { newPathwayForm, formFromPathway, pathwayFromForm, setText, pickElement, removeElement } from '../src/pathway-form.js';
import { elementTags, addContext, setContextLabel, setContextElement, removeContext, contextReport, proposeContexts } from '../src/pathway-contexts.js';

const el = (id, tags) => JSON.parse(JSON.stringify(element({
  manifest: { id, name: 'Demo', type: 'contextual-element', version: '0.1.0', publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft' },
  intent: { purpose: 'P.', setting: 'S.', population: 'Q.', exclusions: [], rationale: 'R.' },
  fields: [{ key: 'a', label: 'Label a', type: 'string', cardinality: { min: 0, max: 1 }, epistemic: ['absent'], sourceClasses: ['imported'], ...(tags ? { contexts: tags } : {}) }],
  provenance: { origin: 'O', basis: 'B' },
})));
const TEXT = { id: 'demo.path', name: 'Demo path', version: '0.1.0', publisherName: 'Synthetic', scope: 'Scope.', intendedUse: 'Use.' };
const filled = () => { let f = newPathwayForm(); for (const [n, v] of Object.entries(TEXT)) f = setText(f, n, v).form; return f; };
const A = el('demo.a', ['diabetes']), B = el('demo.b', ['ckd']), C = el('demo.c');
const three = () => [A, B, C].reduce((f, e) => pickElement(f, e).form, filled());
const withCtx = () => { let f = three(); f = addContext(f, 'diabetes').form; f = setContextElement(f, 0, 'demo.a', true).form; f = addContext(f, 'ckd').form; return setContextElement(f, 1, 'demo.b', true).form; };

test('1 addContext accepts a known tag, refuses an unknown one and a repeat', () => {
  const f = addContext(three(), 'diabetes');
  assert.equal(f.ok, true);
  assert.deepEqual(f.form.contexts, [{ id: 'diabetes', label: 'diabetes', elements: [] }]);
  const bad = addContext(f.form, 'asthma');
  assert.equal(bad.code, 'P-007');
  assert.equal(addContext(f.form, 'diabetes').code, 'P-008');
  assert.equal(bad.form, f.form);
});

test('2 label and element edits work, refuse an element not in the pathway, keep form order', () => {
  let f = addContext(three(), 'ckd').form;
  f = setContextLabel(f, 0, 'Kidney').form;
  f = setContextElement(f, 0, 'demo.c', true).form;
  f = setContextElement(f, 0, 'demo.a', true).form;
  assert.equal(f.contexts[0].label, 'Kidney');
  assert.deepEqual(f.contexts[0].elements, ['demo.a', 'demo.c']);
  assert.equal(setContextElement(f, 0, 'demo.zzz', true).code, 'P-003');
  assert.equal(setContextElement(f, 5, 'demo.a', true).code, 'P-003');
  assert.deepEqual(setContextElement(f, 0, 'demo.a', false).form.contexts[0].elements, ['demo.c']);
});

test('3 removeContext works; removeElement cleans contexts and drops an empty one', () => {
  const f = withCtx();
  assert.deepEqual(removeContext(f, 0).form.contexts.map((c) => c.id), ['ckd']);
  assert.equal(removeContext(f, 9).code, 'P-003');
  const r = removeElement(f, 'demo.a').form;
  assert.deepEqual(r.contexts.map((c) => c.id), ['ckd']);
  assert.deepEqual(r.contexts[0].elements, ['demo.b']);
});

test('4 a pathway with contexts passes all eight layers; a wrong tag fails V5-047', () => {
  const ok = pathwayFromForm(withCtx());
  assert.equal(ok.ok, true, JSON.stringify(ok));
  const v = validatePanel(ok.artefact, { known: [A, B, C] });
  assert.equal(v.outcome, 'passed');
  assert.ok(v.layers.every((l) => l.outcome === 'passed'));
  const bad = setContextElement(withCtx(), 0, 'demo.b', true).form;
  const built = pathwayFromForm(bad);
  assert.equal(built.ok, true, JSON.stringify(built));
  const w = validatePanel(built.artefact, { known: [A, B, C] });
  assert.notEqual(w.outcome, 'passed');
  assert.ok(JSON.stringify(w).includes('CCIS-V5-047'));
});

test('5 round trip with contexts and an x- member on a context gives identical bytes', () => {
  const art = pathwayFromForm(withCtx()).artefact;
  const withX = JSON.parse(JSON.stringify(art));
  withX.contexts[0]['x-note'] = 'kept';
  const back = formFromPathway(withX);
  assert.equal(back.ok, true);
  assert.equal(back.form.contexts.length, 2);
  assert.equal(back.form.kept.root.contexts, undefined);
  assert.equal(JSON.stringify(pathwayFromForm(back.form).artefact), JSON.stringify(withX));
});

test('6 contextReport rows: agrees, differs, no tags, unknown element', () => {
  let f = withCtx();
  f = setContextElement(f, 0, 'demo.c', true).form;
  f = setContextElement(f, 1, 'demo.a', true).form;
  const rows = contextReport(f, [A, B, C]);
  assert.deepEqual(rows.map((r) => r.agrees), [false, true, true]);
  assert.deepEqual(rows[0], { element: 'demo.a', tags: ['diabetes'], listedUnder: ['ckd', 'diabetes'], agrees: false });
  assert.deepEqual(rows[2].tags, []);
  assert.deepEqual(contextReport(f, [A])[1], { element: 'demo.b', tags: null, listedUnder: ['ckd'], agrees: null });
  assert.deepEqual(elementTags(A), ['diabetes']);
});

test('7 proposeContexts is additive, deterministic and leaves a hand-made context untouched', () => {
  const hand = setContextLabel(addContext(three(), 'ckd').form, 0, 'My kidney group').form;
  const p = proposeContexts(hand, [A, B, C]);
  assert.deepEqual(p.contexts.map((c) => c.id), ['ckd', 'diabetes']);
  assert.equal(p.contexts[0].label, 'My kidney group');
  assert.deepEqual(p.contexts[0].elements, ['demo.b']);
  assert.deepEqual(p.contexts[1].elements, ['demo.a']);
  assert.equal(JSON.stringify(proposeContexts(hand, [A, B, C])), JSON.stringify(p));
  assert.equal(JSON.stringify(proposeContexts(p, [A, B, C])), JSON.stringify(p));
  assert.equal(proposeContexts(three(), [C]).contexts.length, 0);
});

test('8 results are frozen, inputs unchanged, refusals quote no value', () => {
  const f = three(), before = JSON.stringify(f);
  const r = addContext(f, 'diabetes');
  assert.ok(Object.isFrozen(r.form) && Object.isFrozen(r.form.contexts));
  assert.ok(Object.isFrozen(contextReport(f, [A])));
  proposeContexts(f, [A, B]);
  assert.equal(JSON.stringify(f), before);
  const bad = addContext(f, 'SECRET-TAG-123');
  assert.ok(!JSON.stringify(bad).includes('SECRET-TAG-123'.toLowerCase()) && !bad.sentence.includes('SECRET'));
});
