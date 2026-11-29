// Row F14b: section editing in the composer model. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { element } from '../vendor/ccis/ccis-sdk-element.js';
import { validatePanel } from '../src/validate-panel.js';
import { newPathwayForm, formFromPathway, pathwayFromForm, setText, pickElement } from '../src/pathway-form.js';
import { addSection, renameSection, removeSection, moveSection, moveItem, addSectionItem, removeSectionItem } from '../src/pathway-sections.js';

const el = (id) => JSON.parse(JSON.stringify(element({
  manifest: { id, name: 'Demo', type: 'contextual-element', version: '0.1.0', publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft' },
  intent: { purpose: 'P.', setting: 'S.', population: 'Q.', exclusions: [], rationale: 'R.' },
  fields: [{ key: 'a', label: 'Label a', type: 'string', cardinality: { min: 0, max: 1 }, epistemic: ['absent'], sourceClasses: ['imported'] }],
  provenance: { origin: 'O', basis: 'B' },
})));
const TEXT = { id: 'demo.path', name: 'Demo path', version: '0.1.0', publisherName: 'Synthetic', scope: 'Scope.', intendedUse: 'Use.' };
const filled = () => { let f = newPathwayForm(); for (const [n, v] of Object.entries(TEXT)) f = setText(f, n, v).form; return f; };
const A = el('demo.a'), B = el('demo.b');
const two = () => pickElement(pickElement(filled(), A).form, B).form; // one section "main": a, b
const ids = (f) => f.sections.map((s) => s.id);
const names = (s) => s.items.map((i) => i.element ?? i.section);

test('1 addSection works, refuses a repeat id and non-text', () => {
  const f = addSection(two(), 'extra', 'Extra');
  assert.equal(f.ok, true);
  assert.deepEqual(f.form.sections[1], { id: 'extra', label: 'Extra', items: [] });
  assert.equal(addSection(f.form, 'extra', 'X').code, 'P-009');
  assert.equal(addSection(f.form, '', 'X').code, 'P-003');
  assert.equal(addSection(f.form, 'q', 5).code, 'P-003');
});

test('2 renameSection changes the label only', () => {
  const r = renameSection(two(), 0, 'Renamed');
  assert.equal(r.form.sections[0].label, 'Renamed');
  assert.equal(r.form.sections[0].id, 'main');
  assert.equal(renameSection(two(), 3, 'X').code, 'P-003');
});

test('3 removeSection moves items to the previous section (next if first), loses none, refuses the last', () => {
  let f = addSection(addSection(two(), 's2', 'S2').form, 's3', 'S3').form;
  f = moveItem(f, { section: 0, item: 1 }, { section: 1, item: 0 }).form; // main: a; s2: b
  const mid = removeSection(f, 1).form;
  assert.deepEqual(ids(mid), ['main', 's3']);
  assert.deepEqual(names(mid.sections[0]), ['demo.a', 'demo.b']);
  const first = removeSection(f, 0).form;
  assert.deepEqual(names(first.sections[0]), ['demo.a', 'demo.b']);
  assert.deepEqual(ids(first), ['s2', 's3']);
  assert.equal(removeSection(two(), 0).code, 'P-003');
});

test('4 moveSection and moveItem reorder and refuse out of range', () => {
  const f = addSection(two(), 's2', 'S2').form;
  assert.deepEqual(ids(moveSection(f, 1, -1).form), ['s2', 'main']);
  assert.equal(moveSection(f, 0, -1).code, 'P-003');
  assert.deepEqual(names(moveItem(f, { section: 0, item: 1 }, { section: 0, item: 0 }).form.sections[0]), ['demo.b', 'demo.a']);
  assert.deepEqual(names(moveItem(f, { section: 0, item: 0 }, { section: 1, item: 0 }).form.sections[1]), ['demo.a']);
  assert.equal(moveItem(f, { section: 0, item: 5 }, { section: 1, item: 0 }).code, 'P-003');
  assert.equal(moveItem(f, { section: 0, item: 0 }, { section: 1, item: 9 }).code, 'P-003');
});

test('5 addSectionItem accepts a known name, refuses an unknown; removeSectionItem refuses an element item', () => {
  const f = addSectionItem(two(), 0, 'core.problems');
  assert.deepEqual(f.form.sections[0].items[2], { kind: 'section', section: 'core.problems' });
  const bad = addSectionItem(two(), 0, 'core.invented');
  assert.equal(bad.code, 'P-005');
  assert.equal(removeSectionItem(f.form, { section: 0, item: 0 }).code, 'P-003');
  assert.equal(removeSectionItem(f.form, { section: 0, item: 2 }).form.sections[0].items.length, 2);
});

test('6 a pathway with two sections, a section item and an empty section passes all eight layers; an unplaced element fails V5-037', () => {
  let f = addSectionItem(addSection(two(), 'empty', 'Empty').form, 0, 'core.problems').form;
  f = moveItem(f, { section: 0, item: 1 }, { section: 0, item: 0 }).form;
  const r = pathwayFromForm(f);
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.deepEqual(r.artefact.entryForm.sections.map((s) => s.id), ['main']);
  const v = validatePanel(r.artefact, { known: [A, B] });
  assert.equal(v.outcome, 'passed');
  const lost = removeSectionItem(f, { section: 0, item: 0 }); // item 0 is an element now: refused
  assert.equal(lost.ok, false);
  const art = JSON.parse(JSON.stringify(r.artefact));
  art.entryForm.sections[0].items = art.entryForm.sections[0].items.filter((i) => i.element !== 'demo.b');
  assert.ok(JSON.stringify(validatePanel(art, { known: [A, B] })).includes('CCIS-V5-037'));
});

test('7 round trip of an opened pathway with sections gives identical bytes', () => {
  const art = pathwayFromForm(addSectionItem(addSection(two(), 's2', 'S2').form, 0, 'core.allergies').form).artefact;
  const back = formFromPathway(JSON.parse(JSON.stringify(art)));
  assert.equal(back.ok, true);
  assert.equal(JSON.stringify(pathwayFromForm(back.form).artefact), JSON.stringify(art));
});

test('8 results are frozen, inputs unchanged, refusals quote no value', () => {
  const f = two(), before = JSON.stringify(f);
  const r = addSection(f, 'x', 'X');
  assert.ok(Object.isFrozen(r.form) && Object.isFrozen(r.form.sections));
  moveSection(f, 0, 0); removeSection(addSection(f, 'y', 'Y').form, 0);
  assert.equal(JSON.stringify(f), before);
  const bad = addSectionItem(f, 0, 'SECRET-NAME-123');
  assert.equal(bad.ok, false);
  assert.ok(!JSON.stringify(bad).includes('SECRET'));
});
