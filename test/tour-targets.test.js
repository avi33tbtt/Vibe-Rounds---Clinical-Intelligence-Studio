// Row U4.13 (Studio): for every tour step, the target is on the built page and the "next when" can be met, so a change to the page cannot silently break a tutorial.
// Prototype. Synthetic data only. Not for clinical use. The checker below is test-side only: it does not touch the shared `src/tour-model.js`, which CCIS and the EMR copy byte for byte.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import jsdom from 'jsdom';
import { checkTour, nextWhenMet } from '../src/tour-model.js';
import { DEMO_TOUR } from '../src/demo-tour.js';
import { BUILDER_TOUR } from '../src/builder-tour.js';
import { START_HERE } from '../src/start-here-data.js';
const { JSDOM } = jsdom;
const builtPage = () => new JSDOM(readFileSync(new URL('../index.html', import.meta.url), 'utf8'), { runScripts: 'dangerously' }).window.document;

const read = (doc, selector) => { try { return { ok: true, node: doc.querySelector(selector) }; } catch { return { ok: false, node: null }; } };
const SIMPLE = /^([a-z][a-z0-9]*)?(#[A-Za-z][\w-]*)?((?:\.[A-Za-z][\w-]*)*)$/;
// Try to make an "exists" condition true the way the page could: add a node matching its last part under the part before it. Undoes itself.
function canMakeExist(doc, selector) {
  const parts = selector.trim().split(/\s*>\s*|\s+/);
  const m = SIMPLE.exec(parts[parts.length - 1]);
  if (!m || !(m[1] || m[2] || m[3])) return false;
  const parent = parts.length > 1 ? read(doc, parts.slice(0, -1).join(' ')).node : doc.body;
  if (!parent) return false;
  const n = doc.createElement(m[1] || 'span');
  if (m[2]) n.id = m[2].slice(1);
  for (const c of (m[3] || '').split('.').filter(Boolean)) n.classList.add(c);
  parent.append(n);
  const ok = doc.querySelector(selector) !== null;
  n.remove();
  return ok;
}
// All the problems of one tour on one document, as sentences that name the step. An empty list means every step can be shown and finished.
export function tourProblems(tour, doc) {
  const c = checkTour(tour);
  if (!c.ok) return [c.sentence];
  const out = [];
  tour.steps.forEach((s, i) => {
    const at = `step ${i + 1} (${s.id})`;
    if (s.target !== null) {
      const r = read(doc, s.target);
      if (!r.ok) out.push(`${at}: the target cannot be read`); else if (!r.node) out.push(`${at}: the target is not on the page`);
    }
    const w = s.nextWhen;
    if (w.kind === 'manual') return;
    const r = read(doc, w.selector);
    if (!r.ok) return out.push(`${at}: the "next when" selector cannot be read`);
    if (nextWhenMet(doc, w)) return out.push(`${at}: the "next when" is already met on a clean page, so the step would move on by itself`);
    if (w.kind === 'exists' && !canMakeExist(doc, w.selector)) out.push(`${at}: nothing could make the "next when" true`);
    if (w.kind === 'text') {
      if (!r.node) return out.push(`${at}: the place where the text should appear is not on the page`);
      const old = r.node.textContent; r.node.textContent = w.text;
      const ok = nextWhenMet(doc, w); r.node.textContent = old;
      if (!ok) out.push(`${at}: the text could not make the "next when" true`);
    }
  });
  return out;
}
const problems = tourProblems;

const REGISTRY = { demo: DEMO_TOUR, 'builder-pathway': BUILDER_TOUR };
const EXTERNAL = ['clinician-case', 'reviewer-package']; // tours the Start here cards name that live in the EMR (U4.4, U4.6), not in this page

test('1. the registry in studio-app.js is exactly the tours checked here, and every Start here card names one of them or an EMR tour', () => {
  const src = readFileSync(new URL('../src/studio-app.js', import.meta.url), 'utf8');
  const line = src.split('\n').find((l) => l.startsWith('const TOURS = {'));
  assert.ok(line, 'const TOURS line not found');
  const keys = [...line.split('//')[0].matchAll(/(?:^|[{,]\s*)'?([a-z][a-z0-9-]*)'?\s*:/g)].map((m) => m[1]);
  assert.deepEqual(keys.sort(), Object.keys(REGISTRY).sort(), 'a tour was added to or removed from studio-app.js: add it to REGISTRY in this test');
  for (const c of START_HERE.cards) assert.ok(c.tour in REGISTRY || EXTERNAL.includes(c.tour), `card ${c.id} names an unknown tour ${c.tour}`);
});

test('2. every step of every Studio tour has its target on the built page and a "next when" that can be met', () => {
  for (const [id, tour] of Object.entries(REGISTRY)) assert.deepEqual(problems(tour, builtPage()), [], id);
});

test('3. the checker catches a missing target, an unreadable selector, a step that moves on by itself, and a condition nothing can meet', () => {
  const doc = new JSDOM('<body><div id="a"></div><div id="later"></div><p id="t">hello</p></body>').window.document;
  const tour = (nextWhen, target = '#a') => ({ id: 'x', title: 'X', steps: [{ id: 's', text: 'Step.', target, nextWhen }] });
  const has = (t, re) => assert.match(problems(t, doc).join(' | '), re);
  assert.deepEqual(problems(tour({ kind: 'manual' }), doc), []);
  has(tour({ kind: 'manual' }, '#gone'), /target is not on the page/);
  has(tour({ kind: 'manual' }, 'div:nope'), /target cannot be read/);
  has(tour({ kind: 'exists', selector: 'div:nope' }), /selector cannot be read/);
  has(tour({ kind: 'exists', selector: '#a' }), /already met/);
  assert.deepEqual(problems(tour({ kind: 'exists', selector: '#later .chip' }), doc), []);
  has(tour({ kind: 'exists', selector: '#nowhere .chip' }), /nothing could make/);
  assert.deepEqual(problems(tour({ kind: 'text', selector: '#t', text: 'bye' }), doc), []);
  has(tour({ kind: 'text', selector: '#t', text: 'hello' }), /already met/);
  has(tour({ kind: 'text', selector: '#missing', text: 'x' }), /not on the page/);
  assert.deepEqual(problems(tour({ kind: 'absent', selector: '#a' }), doc), []);
  has(tour({ kind: 'absent', selector: '#missing' }), /already met/);
  assert.equal(doc.getElementById('a') !== null && doc.getElementById('t').textContent === 'hello', true, 'the checker leaves the page as it found it');
});

test('4. breakage check: removing a target from the built page makes test 2 fail', () => {
  const doc = builtPage();
  doc.querySelector(BUILDER_TOUR.steps[3].target).remove();
  assert.match(problems(BUILDER_TOUR, doc).join(' '), /step 4 .*target is not on the page/);
});
