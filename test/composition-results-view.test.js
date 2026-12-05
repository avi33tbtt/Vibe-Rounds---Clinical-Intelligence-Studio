// Row F18b: the composition view, choices and results, in jsdom (not wired). Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { mountCompositionResults, HINT_NOTE } from '../src/composition-results-view.js';

const ok = (over = {}) => ({ ok: true, ready: true, group: { sharedConcepts: [{ concept: 'glucose', meaning: 'Glucose', owner: { element: 'e.one', field: 'a' }, fields: [{ element: 'e.one', field: 'a' }, { element: 'e.two', field: 'b' }] }] }, revisions: [], notes: [], ...over });
const second = () => ({ ok: false, blockers: [{ status: 'second-owner', concept: 'glucose', message: 'Two owners.' }], report: { concepts: [{ concept: 'glucose', owner: null, users: [{ element: 'e.one', key: 'a' }, { element: 'e.three', key: 'c' }], unit: null, status: 'second-owner' }] } });
const setup = (arg) => {
  const dom = new JSDOM('<!doctype html><body><div id="r"></div></body>');
  const { document } = dom.window;
  const events = [];
  const view = mountCompositionResults({ document, root: document.getElementById('r'), onEdit: (e) => events.push(e) });
  if (arg) view.setResult(arg);
  const click = (n) => n.dispatchEvent(new dom.window.Event('click', { bubbles: true }));
  const q = (s) => [...document.querySelectorAll(s)];
  const text = () => document.body.textContent;
  return { dom, document, events, view, click, q, text };
};
const btn = (q, t) => q('button').find((b) => b.textContent === t);

test('1 an ok group draws its shared concepts and Ready', () => {
  const { q, text } = setup({ result: { group: ok(), pathway: { ok: true, pathway: {}, notes: [] } } });
  assert.ok(text().includes('Group: Ready') && text().includes('Pathway: Built'));
  assert.equal(q('tbody tr').length, 1);
  assert.ok(q('tbody tr')[0].textContent.includes('e.two.b'));
});

test('2 a second-owner row draws a select of its fields; Choose reports the selected one; current choice is preselected', () => {
  const { q, events, click } = setup({ result: { group: second(), pathway: null }, choices: { glucose: { element: 'e.three', key: 'c' } } });
  assert.deepEqual(q('select option').map((o) => o.textContent), ['e.one.a', 'e.three.c']);
  assert.equal(q('select')[0].value, 'e.three\u0000c');
  click(btn(q, 'Choose'));
  assert.deepEqual(events, [{ kind: 'choose', concept: 'glucose', element: 'e.three', key: 'c' }]);
  q('select')[0].value = 'e.one\u0000a';
  click(btn(q, 'Choose'));
  assert.deepEqual(events[1], { kind: 'choose', concept: 'glucose', element: 'e.one', key: 'a' });
});

test('3 Clear choice reports clear-choice', () => {
  const { q, events, click } = setup({ result: { group: second(), pathway: null } });
  click(btn(q, 'Clear choice'));
  assert.deepEqual(events, [{ kind: 'clear-choice', concept: 'glucose' }]);
});

test('4 blockers, revisions and notes appear as lines; Not ready when ready is false', () => {
  const g = ok({ ready: false, revisions: [{ element: 'e.three', key: 'c', action: 'make-user-of', owner: { element: 'e.one', key: 'a' } }], notes: ['A note.'] });
  const { text } = setup({ result: { group: g, pathway: null, pathwayNote: { code: 'C-004', sentence: 'Resolve the owner revisions and build the group first.' } } });
  assert.ok(text().includes('Group: Not ready: owner revisions are open'));
  assert.ok(text().includes('e.three.c becomes a user of e.one.a'));
  assert.ok(text().includes('A note.'));
  assert.ok(setup({ result: { group: second(), pathway: null } }).text().includes('second-owner: Two owners.'));
});

test('5 a null pathway shows the note sentence; blocked and built are shown', () => {
  const note = { code: 'C-004', sentence: 'Resolve the owner revisions and build the group first.' };
  assert.ok(setup({ result: { group: ok({ ready: false }), pathway: null, pathwayNote: note } }).text().includes(`Pathway: ${note.sentence}`));
  assert.ok(setup({ result: { group: ok(), pathway: { ok: false, blockers: [{ status: 'missing-text', concept: null, message: 'M.' }] } } }).text().includes('Pathway: Blocked'));
  assert.ok(setup({ result: { group: ok(), pathway: { ok: true, notes: [] } } }).text().includes('Pathway: Built'));
});

test('6 a possible-duplicate row has the hint class and the sentence, and no select', () => {
  const g = { ok: false, blockers: [], report: { concepts: [{ concept: 'x', owner: { element: 'e.a', key: 'k' }, users: [{ element: 'e.b', key: 'm' }], unit: null, status: 'possible-duplicate' }] } };
  const { q, text } = setup({ result: { group: g, pathway: null } });
  assert.equal(q('tr.hint').length, 1);
  assert.ok(text().includes(HINT_NOTE));
  assert.equal(q('select').length, 0);
});

test('7 hostile strings stay text; setResult twice keeps one listener', () => {
  const bad = '<img src=x onerror=1>';
  const g = { ok: false, blockers: [{ status: bad, concept: bad, message: bad }], report: { concepts: [{ concept: bad, owner: null, users: [{ element: bad, key: bad }, { element: 'e.z', key: 'z' }], unit: null, status: 'second-owner' }] } };
  const { q, view, events, click, document, text } = setup({ result: { group: g, pathway: null } });
  view.setResult({ result: { group: g, pathway: null } });
  assert.equal(document.querySelectorAll('img, b').length, 0);
  assert.ok(text().includes(bad));
  click(btn(q, 'Choose'));
  assert.equal(events.length, 1);
});

test('8 the module source has no inline handler, innerHTML or browser storage', () => {
  const src = readFileSync(new URL('../src/composition-results-view.js', import.meta.url), 'utf8');
  assert.ok(!/innerHTML|insertAdjacentHTML|onclick|localStorage|sessionStorage|indexedDB/.test(src));
});

test('9 an ok group with a choice shows the chosen owner and a Clear choice that reports; no choice shows neither', () => {
  const a = setup({ result: { group: ok(), pathway: null }, choices: { glucose: { element: 'e.one', key: 'a' } } });
  assert.ok(a.text().includes('Chosen owner: e.one.a'));
  a.click(btn(a.q, 'Clear choice'));
  assert.deepEqual(a.events, [{ kind: 'clear-choice', concept: 'glucose' }]);
  const b = setup({ result: { group: ok(), pathway: null } });
  assert.ok(!b.text().includes('Chosen owner') && !btn(b.q, 'Clear choice'));
});

test('10 a choice for a concept that is not a row is listed as not used with Clear choice; hostile code stays text', () => {
  const bad = '<img src=x onerror=1>';
  const { q, text, events, click, document } = setup({ result: { group: ok(), pathway: null }, choices: { [bad]: { element: 'e.x', key: 'k' } } });
  assert.ok(text().includes(`Choice for ${bad} is not used.`));
  assert.equal(document.querySelectorAll('img, b').length, 0);
  click(btn(q, 'Clear choice'));
  assert.deepEqual(events, [{ kind: 'clear-choice', concept: bad }]);
});

test('c3 the status cell is a badge: ok is green, any other status is a warning, and the status word is unchanged', () => {
  const { document } = setup({ result: { group: ok(), pathway: { ok: true } } });
  const b = document.querySelector('tbody td .badge');
  assert.equal(b.textContent, 'ok');
  assert.ok(b.classList.contains('badge-ok'));
  const s = setup({ result: { group: second(), pathway: { ok: false, blockers: [] } } });
  assert.ok(s.document.querySelector('tbody td .badge-warn'));
});
