// Row U3.4c1: the sections view shows a numbered overview in build order. jsdom, no network. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { element } from '../vendor/ccis/ccis-sdk-element.js';
import { newPathwayForm, pickElement } from '../src/pathway-form.js';
import { addSection, addSectionItem, renameSection } from '../src/pathway-sections.js';
import { mountPathwaySections, ORDER_NOTE } from '../src/pathway-sections-view.js';

const el = (id) => JSON.parse(JSON.stringify(element({
  manifest: { id, name: 'Demo', type: 'contextual-element', version: '0.1.0', publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft' },
  intent: { purpose: 'P.', setting: 'S.', population: 'Q.', exclusions: [], rationale: 'R.' },
  fields: [{ key: 'a', label: 'Label a', type: 'string', cardinality: { min: 0, max: 1 }, epistemic: ['absent'], sourceClasses: ['imported'] }],
  provenance: { origin: 'O', basis: 'B' },
})));
const base = () => addSection(addSectionItem(pickElement(pickElement(newPathwayForm(), el('demo.a')).form, el('demo.b')).form, 0, 'core.problems').form, 'second', 'Second').form;
const setup = (form = base()) => {
  const dom = new JSDOM('<!doctype html><body><div id="r"></div></body>');
  const { document } = dom.window;
  const events = [];
  const view = mountPathwaySections({ document, root: document.getElementById('r'), onEdit: (e) => events.push(e) });
  view.setForm(form);
  return { document, events, view };
};

test('1. a Sections heading, a note and one overview line per section, in the order of the form', () => {
  const { document } = setup();
  const form = base();
  assert.equal(document.querySelector('h3').textContent, 'Sections');
  assert.ok([...document.querySelectorAll('p.muted')].some((p) => p.textContent === ORDER_NOTE));
  const lines = [...document.querySelectorAll('ul.order > li')].map((l) => l.textContent);
  assert.equal(lines.length, form.sections.length);
  form.sections.forEach((s, i) => assert.ok(lines[i].startsWith(`${s.id}: `), lines[i]));
  assert.match(lines.at(-1), /\(0 items\)$/);
});

test('2. the overview holds no control, and the section forms below it are unchanged', () => {
  const { document } = setup();
  assert.equal(document.querySelectorAll('ul.order button, ul.order input, ul.order select, ul.order [data-edit]').length, 0);
  assert.equal(document.querySelectorAll('details[data-where]').length, base().sections.length);
  assert.ok([...document.querySelectorAll('button')].some((b) => b.textContent === 'Move section down'));
});

test('3. a hostile label stays text and an empty label says so', () => {
  const evil = '<img src=x onerror=alert(1)>';
  const form = renameSection(base(), 0, evil).form;
  const { document } = setup(form);
  assert.equal(document.querySelectorAll('img').length, 0);
  assert.ok([...document.querySelectorAll('ul.order > li')][0].textContent.includes(evil));
  const blank = JSON.parse(JSON.stringify(base()));
  blank.sections[0].label = ''; // the model refuses an empty label, but a loaded draft can hold one
  const { document: d2 } = setup(blank);
  assert.match(d2.querySelector('ul.order > li').textContent, /\(no label\)/);
});

test('4. the style gives the overview numbers and the source uses no innerHTML', () => {
  assert.match(readFileSync(new URL('../src/studio-app.css', import.meta.url), 'utf8'), /\.order\{list-style:decimal/);
  assert.ok(!/innerHTML/.test(readFileSync(new URL('../src/pathway-sections-view.js', import.meta.url), 'utf8')));
});
