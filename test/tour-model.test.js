// Row U4.3a: the pure tour model. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { checkTour, tourState, moveIndex, nextWhenMet } from '../src/tour-model.js';

const step = (o = {}) => ({ id: 's1', text: 'Choose the sample.', target: '#catalogue', nextWhen: { kind: 'manual' }, ...o });
const tour = (steps = [step()]) => ({ id: 'demo', title: 'A demo tour', steps });

test('1 a good tour passes; each kind of next-when is accepted', () => {
  const t = tour([step(), step({ id: 's2', target: null, nextWhen: { kind: 'exists', selector: '#a' } }), step({ id: 's3', nextWhen: { kind: 'absent', selector: '.b' } }), step({ id: 's4', nextWhen: { kind: 'text', selector: '#status', text: 'Loaded' } })]);
  assert.deepEqual(checkTour(t), { ok: true });
});

test('2 bad tours are refused with a sentence that names the step and never the text', () => {
  const cases = [null, {}, tour([]), tour(Array.from({ length: 31 }, (_, i) => step({ id: `s${i}` }))),
    tour([step({ id: 'Bad Id' })]), tour([step(), step()]), tour([step({ text: '' })]), tour([step({ text: 'x'.repeat(301) })]),
    tour([step({ target: '<img onerror=x>' })]), tour([step({ target: 'a{b}' })]), tour([step({ nextWhen: { kind: 'click' } })]),
    tour([step({ nextWhen: { kind: 'text', selector: '#a', text: '' } })]), tour([step({ nextWhen: undefined })])];
  for (const c of cases) { const r = checkTour(c); assert.equal(r.ok, false); assert.doesNotMatch(r.sentence, /onerror|Bad Id|a\{b\}/); }
  assert.match(checkTour(tour([step(), step({ id: 's2', text: '' })])).sentence, /^Step 2 /);
});

test('3 tourState gives the step, the label and first/last; the index is clamped', () => {
  const t = tour([step(), step({ id: 's2' }), step({ id: 's3' })]);
  assert.deepEqual([tourState(t, 0).label, tourState(t, 0).first, tourState(t, 0).last], ['Step 1 of 3', true, false]);
  assert.equal(tourState(t, 99).index, 2);
  assert.equal(tourState(t, -5).index, 0);
  assert.equal(tourState(t, 'x').index, 0);
  assert.equal(tourState(t, 2).last, true);
  assert.equal(tourState({}, 0).ok, false);
});

test('4 moveIndex never leaves the tour', () => {
  assert.deepEqual([moveIndex(3, 0, -1), moveIndex(3, 0, 1), moveIndex(3, 2, 1), moveIndex(3, 1, -1), moveIndex(0, 0, 1), moveIndex(3, 'x', 1)], [0, 1, 2, 0, 0, 1]);
});

test('5 nextWhenMet reads a document: exists, absent, text; manual is never met', () => {
  const d = new JSDOM('<p id="status">Library Loaded.</p>').window.document;
  assert.equal(nextWhenMet(d, { kind: 'exists', selector: '#status' }), true);
  assert.equal(nextWhenMet(d, { kind: 'exists', selector: '#nope' }), false);
  assert.equal(nextWhenMet(d, { kind: 'absent', selector: '#nope' }), true);
  assert.equal(nextWhenMet(d, { kind: 'text', selector: '#status', text: 'Loaded' }), true);
  assert.equal(nextWhenMet(d, { kind: 'text', selector: '#status', text: 'Failed' }), false);
  assert.equal(nextWhenMet(d, { kind: 'manual' }), false);
});

test('6 nextWhenMet never throws on a bad selector, bad condition or missing document', () => {
  const d = new JSDOM('<p id="a"></p>').window.document;
  for (const w of [{ kind: 'exists', selector: '#a[' }, { kind: 'exists', selector: '<x>' }, { kind: 'zzz' }, null, 'x', { kind: 'text', selector: '#a' }]) assert.equal(nextWhenMet(d, w), false);
  assert.equal(nextWhenMet(null, { kind: 'exists', selector: '#a' }), false);
});

test('7 hostile step text stays data: returned as given, never evaluated or changed', () => {
  const evil = '<img src=x onerror=alert(1)> {{x}} ${y}';
  const s = tourState(tour([step({ text: evil })]), 0);
  assert.equal(s.step.text, evil);
  const r = tourState(tour([step({ id: '__proto__' })]), 0);
  assert.equal(r.ok, false);
});

test('8 the module is pure: no imports, document, storage, network, clock or randomness', () => {
  const src = readFileSync(new URL('../src/tour-model.js', import.meta.url), 'utf8').replace(/\/\/.*$/gm, '');
  assert.equal(/^import /m.test(src), false);
  for (const w of ['document', 'window', 'localStorage', 'sessionStorage', 'fetch', 'XMLHttpRequest', 'Date', 'Math.random', 'eval', 'innerHTML', 'setTimeout']) assert.equal(new RegExp(`\\b${w}\\b`).test(src), false, w);
});
