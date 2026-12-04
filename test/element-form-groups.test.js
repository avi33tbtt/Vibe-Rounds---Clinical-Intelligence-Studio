// Row U3.4b2: the element editor boxes sit in named groups. jsdom, no network. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { newForm } from '../src/element-form.js';
import { TEXT_NAMES } from '../src/element-form.js';
import { mountElementEditor, ABOUT, GROUP_TITLES } from '../src/element-form-view.js';

const setup = () => {
  const dom = new JSDOM('<!doctype html><body><div id="r"></div></body>');
  const { document } = dom.window;
  const events = [];
  const view = mountElementEditor({ document, root: document.getElementById('r'), onEdit: (e) => events.push(e) });
  view.setForm(newForm());
  return { dom, document, events };
};

test('1. three named groups, each labelled by its own heading, hold every text box and the exclusions box once', () => {
  const { document } = setup();
  const groups = [...document.querySelectorAll('[role="group"]')];
  assert.equal(groups.length, 3);
  for (const g of groups) {
    const h = document.getElementById(g.getAttribute('aria-labelledby'));
    assert.ok(h && g.contains(h) && h.textContent.length > 0);
  }
  assert.deepEqual(groups.map((g) => g.querySelector('h3').textContent), [GROUP_TITLES.about, GROUP_TITLES.purpose, GROUP_TITLES.exclusions]);
  const inGroups = groups.flatMap((g) => [...g.querySelectorAll('[data-edit]')].map((c) => c.getAttribute('data-where')));
  assert.deepEqual(inGroups.sort(), [...TEXT_NAMES.map((n) => `text.${n}`), 'exclusions'].sort());
  assert.deepEqual(TEXT_NAMES.filter((n) => ABOUT.includes(n)), ['id', 'name', 'version', 'publisherName']);
});

test('2. a Questions heading comes before the field sections, and the field sections and buttons are still there', () => {
  const { document } = setup();
  const heads = [...document.querySelectorAll('h3')].map((h) => h.textContent);
  assert.equal(heads.at(-1), GROUP_TITLES.questions);
  const q = document.querySelector('details');
  const h = [...document.querySelectorAll('h3')].at(-1);
  assert.ok(h.compareDocumentPosition(q) & 4); // the details follow the heading
  assert.deepEqual([...document.querySelectorAll('button')].map((b) => b.textContent).slice(-2), ['Add field', 'Check and build']);
});

test('3. edits still report the same events (names and where values unchanged)', () => {
  const { dom, document, events } = setup();
  const box = document.querySelector('[data-where="text.purpose"]');
  box.value = 'Practice only.';
  box.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  assert.deepEqual(events.at(-1), { kind: 'text', name: 'purpose', value: 'Practice only.' });
});

test('4. the source adds no innerHTML or inline handler', () => {
  const src = readFileSync(new URL('../src/element-form-view.js', import.meta.url), 'utf8');
  assert.ok(!/innerHTML|\sonclick|\.on[a-z]+\s*=/.test(src));
});
