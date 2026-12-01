// Row U1.7b: label first, concept key second in Studio. Node only. Synthetic data only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import '../vendor/ccis/ccis-validator.js'; // loads first: the vendored validator and concept-owners import each other
import { cleanLabel, labelFirst, displaysFromElements, firstLabel, packageLabels, conceptText, MAX_LABEL } from '../src/concept-label.js';
import { ownershipReport, renderOwnershipReport, secondOwnerWarnings } from '../src/concept-report.js';
import { mountConceptPicker } from '../src/concept-picker.js';
import { mountCompositionResults } from '../src/composition-results-view.js';

const el = (id, key, code, display) => ({ manifest: { type: 'contextual-element', id, version: '0.1.0' }, fields: [{ key, concept: { codeSystem: { id: 'local', version: '0.1.0' }, code, ...(display ? { display } : {}) } }] });

test('labelFirst: label then key; the key alone when there is no label; control characters and long text are cleaned', () => {
  assert.equal(labelFirst('Glucose', 'glucose'), 'Glucose (glucose)');
  assert.equal(labelFirst(undefined, 'glucose'), 'glucose');
  assert.equal(labelFirst('glucose', 'glucose'), 'glucose');
  assert.equal(cleanLabel('a\u0000b'), 'a b');
  assert.equal(cleanLabel('x'.repeat(300)).length, MAX_LABEL + 3);
  assert.equal(conceptText(undefined, 'k'), 'k');
  assert.equal(conceptText(() => 'L', 'k'), 'L (k)');
});

test('labels come from the package first, then from an element field display; the key is the fallback', () => {
  const pkg = { concepts: [{ key: 'glucose', display: 'Glucose' }] };
  const fromEl = displaysFromElements([el('a', 'k', 'creatinine', 'Creatinine'), el('b', 'k', 'glucose', 'Other name')]);
  const labelOf = firstLabel(packageLabels(pkg), fromEl);
  assert.equal(labelOf('glucose'), 'Glucose');
  assert.equal(labelOf('creatinine'), 'Creatinine');
  assert.equal(labelOf('nothing'), undefined);
  assert.equal(packageLabels(null)('glucose'), undefined);
  assert.equal(displaysFromElements(null)('x'), undefined);
});

test('the ownership report shows the label first in the Concept column; the owner and field names are unchanged', () => {
  const dom = new JSDOM('');
  const els = [el('core.labs', 'glu', 'glucose'), el('htn.core', 'sbp', 'glucose')];
  const node = renderOwnershipReport(dom.window.document, ownershipReport(els), (k) => (k === 'glucose' ? 'Glucose' : undefined));
  const cells = [...node.querySelectorAll('tbody td')].map((c) => c.textContent);
  assert.equal(cells[0], 'Glucose (glucose)');
  assert.ok(cells[1].includes('core.labs.glu'));
  const bare = renderOwnershipReport(dom.window.document, ownershipReport(els));
  assert.equal(bare.querySelector('tbody td').textContent, 'glucose');
});

test('a second-owner warning names the concept label first', () => {
  const known = [el('core.labs', 'glu', 'glucose')];
  const w = secondOwnerWarnings(known, el('htn.core', 'sbp', 'glucose'), (k) => (k === 'glucose' ? 'Glucose' : undefined));
  assert.deepEqual(w, ['Clinical item Glucose (glucose) is already owned by core.labs.glu. Make this field a user of it, or choose another clinical item.']);
});

test('the picker lists "Label (key)" and still sends the bare key on pick', () => {
  const dom = new JSDOM('<div id="r"></div>');
  const { document } = dom.window;
  const api = mountConceptPicker({ document, root: document.getElementById('r'), onPick: (k) => { picked = k; } });
  let picked = null;
  api.setPackage({ id: 'p', version: '0.1.0', system: { id: 'local', version: '0.1.0' }, concepts: [{ key: 'glucose', display: '<b>Glucose</b>', category: '', deprecated: false }] });
  const opt = [...document.querySelectorAll('option')].find((o) => o.value === 'glucose');
  assert.equal(opt.textContent, '<b>Glucose</b> (glucose)');
  assert.equal(document.querySelector('b'), null);
  const select = document.querySelector('select');
  select.value = 'glucose';
  select.dispatchEvent(new dom.window.Event('change'));
  assert.equal(picked, 'glucose');
});

test('the composition table shows the label first, keeps the bare key in data-concept, and works with no labeller', () => {
  const dom = new JSDOM('<div id="r"></div>');
  const { document } = dom.window;
  const result = { group: { ok: false, report: { concepts: [{ concept: 'glucose', status: 'second-owner', owner: null, users: [{ element: 'a', key: 'x' }, { element: 'b', key: 'y' }], unit: null }] } }, pathway: null };
  const labelled = mountCompositionResults({ document, root: document.getElementById('r'), getConceptLabel: () => (k) => (k === 'glucose' ? 'Glucose' : undefined) });
  labelled.setResult({ result, choices: {} });
  assert.equal(document.querySelector('tbody td').textContent, 'Glucose (glucose)');
  assert.equal(document.querySelector('select').getAttribute('data-concept'), 'glucose');
  const dom2 = new JSDOM('<div id="r"></div>');
  const plain = mountCompositionResults({ document: dom2.window.document, root: dom2.window.document.getElementById('r') });
  plain.setResult({ result, choices: {} });
  assert.equal(dom2.window.document.querySelector('tbody td').textContent, 'glucose');
});

test('the module is pure: no imports, no DOM, clock, storage or network', () => {
  const src = readFileSync('src/concept-label.js', 'utf8').replace(/\/\/.*$/gm, '');
  assert.doesNotMatch(src, /^\s*import\s/m);
  assert.doesNotMatch(src, /Date\.now|new Date|Math\.random|fetch\(|localStorage|sessionStorage|document\.|window\.|process\./);
});
