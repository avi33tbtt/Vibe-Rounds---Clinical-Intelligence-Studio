// Row F18a: the composition view, inputs, in jsdom (not wired). Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { newComposition, setCompositionText, setCompositionExclusions, setPathwayExclusions, COMPOSITION_TEXT_NAMES } from '../src/composition.js';
import { mountCompositionInputs } from '../src/composition-view.js';

const AVAIL = [{ key: 'p.a@0.1.0' }, { key: 'p.b@0.1.0' }, { key: 'p.c@0.1.0' }];
const comp = (picked = ['p.a@0.1.0']) => {
  let c = setCompositionText(newComposition(), 'purpose', 'Why.').composition;
  c = setCompositionExclusions(c, ['g1', 'g2']).composition;
  c = setPathwayExclusions(c, ['x1']).composition;
  return { ...JSON.parse(JSON.stringify(c)), pathways: picked };
};
const setup = (c = comp(), available = AVAIL) => {
  const dom = new JSDOM('<!doctype html><body><div id="r"></div></body>');
  const { document } = dom.window;
  const events = [];
  const view = mountCompositionInputs({ document, root: document.getElementById('r'), onEdit: (e) => events.push(e) });
  view.setComposition(c, { available });
  const change = (n) => n.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  const click = (n) => n.dispatchEvent(new dom.window.Event('click', { bubbles: true }));
  const q = (s) => [...document.querySelectorAll(s)];
  return { dom, document, events, view, change, click, q };
};
const btn = (q, title) => q('button').find((b) => b.textContent === title);

test('1 draws one control per text name and both exclusion areas with the values', () => {
  const { q } = setup();
  assert.equal(q('[data-edit="text"]').length, COMPOSITION_TEXT_NAMES.length);
  assert.equal(q('[data-name="purpose"]')[0].value, 'Why.');
  assert.equal(q('[data-edit="exclusions"]')[0].value, 'g1\ng2');
  assert.equal(q('[data-edit="pathway-exclusions"]')[0].value, 'x1');
});

test('2 a text edit reports its name and value', () => {
  const { q, events, change } = setup();
  const n = q('[data-name="scope"]')[0];
  n.value = 'New scope.';
  change(n);
  assert.deepEqual(events, [{ kind: 'text', name: 'scope', value: 'New scope.' }]);
});

test('3 exclusions report lists with empty lines dropped, group and pathway apart', () => {
  const { q, events, change } = setup();
  const g = q('[data-edit="exclusions"]')[0], p = q('[data-edit="pathway-exclusions"]')[0];
  g.value = 'a\n\n  \nb'; change(g);
  p.value = 'c\n'; change(p);
  assert.deepEqual(events, [{ kind: 'exclusions', value: ['a', 'b'] }, { kind: 'pathway-exclusions', value: ['c'] }]);
});

test('4 Add reports a key and offers only unpicked keys; nothing is sent when none is left', () => {
  const { q, events, click } = setup();
  assert.deepEqual(q('select option').map((o) => o.value), ['p.b@0.1.0', 'p.c@0.1.0']);
  click(btn(q, 'Add pathway'));
  assert.deepEqual(events, [{ kind: 'pick', key: 'p.b@0.1.0' }]);
  const none = setup(comp(AVAIL.map((a) => a.key)));
  click(btn(none.q, 'Add pathway'));
  assert.deepEqual(none.events, []);
});

test('5 Remove reports unpick with the key', () => {
  const { q, events, click } = setup();
  click(btn(q, 'Remove'));
  assert.deepEqual(events, [{ kind: 'unpick', key: 'p.a@0.1.0' }]);
});

test('6 showNote shows the sentence as text', () => {
  const { q, view } = setup();
  view.showNote('Pick at least two available pathways first.');
  assert.ok(q('p').some((p) => p.textContent === 'Pick at least two available pathways first.'));
});

test('7 hostile strings stay text; setComposition twice keeps one listener', () => {
  const bad = '<img src=x onerror=1>';
  const { q, view, events, change, document } = setup(comp([bad]), [{ key: bad }, { key: '<b>k</b>' }]);
  let c = setCompositionText(comp([bad]), 'name', bad).composition;
  view.setComposition({ ...JSON.parse(JSON.stringify(c)), pathways: [bad] }, { available: [{ key: '<b>k</b>' }] });
  view.showNote(bad);
  assert.equal(document.querySelectorAll('img, b').length, 0);
  assert.ok(q('li')[0].textContent.includes(bad));
  const n = q('[data-name="name"]')[0];
  change(n);
  assert.equal(events.length, 1);
});

test('8 the module source has no inline handler, innerHTML or browser storage', () => {
  const src = readFileSync(new URL('../src/composition-view.js', import.meta.url), 'utf8');
  assert.ok(!/innerHTML|insertAdjacentHTML|onclick|localStorage|sessionStorage|indexedDB/.test(src));
});
