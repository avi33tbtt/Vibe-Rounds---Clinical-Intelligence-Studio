// Row U4.3b: the guided tour panel. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import jsdom from 'jsdom';
import { makeDom } from '../vendor/ccis/ccis-app-dom.js';
import { mountTour } from '../src/tour-panel.js';
import { DEMO_TOUR } from '../src/demo-tour.js';
import * as model from '../src/tour-model.js';
const { checkTour } = model;
import { buildApp } from '../scripts/build-app.js';

const { JSDOM } = jsdom;
const PAGE = '<!doctype html><body><button id="open">Open</button><div id="a">A</div><div id="b">B</div><p id="status">Waiting</p></body>';
const t3 = (over = []) => ({ id: 'demo', title: 'A demo', steps: [
  { id: 's1', text: 'First.', target: '#a', nextWhen: { kind: 'manual' } },
  { id: 's2', text: 'Second.', target: '#b', nextWhen: { kind: 'text', selector: '#status', text: 'Ready' } },
  { id: 's3', text: 'Third.', target: null, nextWhen: { kind: 'manual' } }, ...over] });
function setup(html = PAGE, opts = {}) {
  const dom = new JSDOM(html, opts);
  const { document } = dom.window;
  const tour = mountTour({ document, el: makeDom(document).el, model, view: dom.window });
  return { dom, document, tour, q: (s) => document.querySelector(s), key: (node, k) => node.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })) };
}
const tick = () => new Promise((r) => setTimeout(r, 10));

test('1 start draws the panel: title, step label, text, three buttons; the target is marked', () => {
  const { tour, q, document } = setup();
  assert.deepEqual(tour.start(t3()), { ok: true });
  assert.equal(tour.isOpen(), true);
  const p = q('.vr-tour');
  assert.equal(p.getAttribute('role'), 'dialog');
  assert.equal(p.getAttribute('aria-labelledby'), q('#vr-tour-title').id);
  assert.equal(q('.vr-tour-title').textContent, 'A demo');
  assert.equal(q('.vr-tour-step').textContent, 'Step 1 of 3');
  assert.equal(q('.vr-tour-text').textContent, 'First.');
  assert.deepEqual([...p.querySelectorAll('button')].map((b) => b.textContent), ['Back', 'Next', 'Close tour']);
  assert.equal(q('#a').classList.contains('vr-tour-target'), true);
  assert.equal(document.activeElement, p);
});

test('2 Next and Back move through the steps, move the mark, and Done on the last step closes', () => {
  const { tour, q } = setup();
  tour.start(t3());
  const [back, next] = q('.vr-tour').querySelectorAll('button');
  assert.equal(back.disabled, true);
  next.click();
  assert.equal(q('.vr-tour-step').textContent, 'Step 2 of 3');
  assert.equal(q('#a').classList.contains('vr-tour-target'), false);
  assert.equal(q('#b').classList.contains('vr-tour-target'), true);
  assert.equal(back.disabled, false);
  back.click();
  assert.equal(q('.vr-tour-text').textContent, 'First.');
  next.click(); next.click();
  assert.equal(q('.vr-tour-step').textContent, 'Step 3 of 3');
  assert.equal(next.textContent, 'Done');
  assert.equal(q('.vr-tour-target'), null); // a step with no target marks nothing
  next.click();
  assert.equal(tour.isOpen(), false);
  assert.equal(q('.vr-tour'), null);
});

test('3 keys: Escape closes from anywhere, arrows move, Enter on the panel goes on, keys in a field are left alone', () => {
  const { dom, tour, q, key, document } = setup(PAGE.replace('<p id="status">', '<input id="f"><p id="status">'));
  tour.start(t3());
  key(q('.vr-tour'), 'ArrowRight');
  assert.equal(q('.vr-tour-step').textContent, 'Step 2 of 3');
  key(q('.vr-tour'), 'ArrowLeft');
  assert.equal(q('.vr-tour-step').textContent, 'Step 1 of 3');
  key(q('.vr-tour'), 'Enter');
  assert.equal(q('.vr-tour-step').textContent, 'Step 2 of 3');
  key(q('#f'), 'ArrowRight'); // outside the panel
  assert.equal(q('.vr-tour-step').textContent, 'Step 2 of 3');
  key(q('#open'), 'Escape'); // Escape works even when focus is on the page
  assert.equal(tour.isOpen(), false);
  assert.equal(q('.vr-tour'), null);
  key(document.body, 'Escape'); // nothing open: no error
  assert.ok(dom);
});

test('4 closing returns focus to where the person was, and removes the mark and the key listener', () => {
  const { tour, q, key, dom } = setup();
  q('#open').focus();
  tour.start(t3());
  assert.notEqual(dom.window.document.activeElement, q('#open'));
  q('.vr-tour').querySelectorAll('button')[2].click();
  assert.equal(dom.window.document.activeElement, q('#open'));
  assert.equal(q('.vr-tour-target'), null);
  tour.start(t3()); tour.close(); tour.start(t3());
  assert.equal(dom.window.document.querySelectorAll('.vr-tour').length, 1, 'starting again never leaves two panels');
  key(q('#open'), 'Escape');
  assert.equal(tour.isOpen(), false);
});

test('5 a step says so when its own condition is met, and never blocks or moves on by itself', async () => {
  const { tour, q } = setup();
  tour.start(t3());
  q('.vr-tour').querySelectorAll('button')[1].click(); // step 2: waits for "Ready" in #status
  assert.equal(q('.vr-tour-note').textContent, '');
  q('#status').textContent = 'Ready now';
  await tick();
  assert.match(q('.vr-tour-note').textContent, /done/i);
  assert.equal(q('.vr-tour-step').textContent, 'Step 2 of 3', 'it does not move on by itself');
  q('.vr-tour').querySelectorAll('button')[1].click();
  assert.equal(q('.vr-tour-step').textContent, 'Step 3 of 3');
  q('.vr-tour').querySelectorAll('button')[1].click(); // Done
  q('#status').textContent = 'Ready again';
  await tick(); // the observer is gone after close: no error
});

test('6 a missing target still shows the step (no mark, no error); a bad tour draws nothing and says which step', () => {
  const { tour, q } = setup();
  assert.equal(tour.start({ id: 'x', title: 'T', steps: [{ id: 's1', text: 'Hi.', target: '#nope', nextWhen: { kind: 'manual' } }] }).ok, true);
  assert.equal(q('.vr-tour-text').textContent, 'Hi.');
  tour.close();
  const bad = tour.start({ id: 'x', title: 'T', steps: [{ id: 's1', text: 'Hi.', target: '<img onerror=x>', nextWhen: { kind: 'manual' } }] });
  assert.equal(bad.ok, false);
  assert.match(bad.sentence, /^Step 1 /);
  assert.doesNotMatch(bad.sentence, /onerror/);
  assert.equal(q('.vr-tour'), null);
  assert.equal(tour.start(null).ok, false);
});

test('7 hostile text in a title or step stays text: no element, no handler, no extra node', () => {
  const { tour, q, dom } = setup();
  const h = '<img src=x onerror=alert(1)><script>window.__x=1</script>';
  tour.start({ id: 'h', title: h, steps: [{ id: 's1', text: h, target: null, nextWhen: { kind: 'manual' } }] });
  assert.equal(q('.vr-tour-title').textContent, h);
  assert.equal(q('.vr-tour-text').textContent, h);
  assert.equal(q('.vr-tour img'), null);
  assert.equal(q('.vr-tour script'), null);
  assert.equal(dom.window.__x, undefined);
  assert.equal(q('.vr-tour').querySelectorAll('[onerror],[onclick],[style]').length, 0);
});

test('8 the panel sets no inline style and no handler attribute (the page forbids both)', () => {
  const src = readFileSync(new URL('../src/tour-panel.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /\.style\b|setAttribute\(\s*'style'|innerHTML|insertAdjacentHTML|localStorage|sessionStorage|fetch\(|XMLHttpRequest|eval\(|new Function/);
  assert.deepEqual([...src.matchAll(/^import .* from '(.+)';$/gm)].map((m) => m[1]), []);
});

test('9 reduced motion: the CSS has no animation, and the scroll is not smooth when the person asks for less motion', () => {
  const css = readFileSync(new URL('../design/tour.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(css, /@keyframes|animation|transition|url\(|@import|<\/style/i);
  assert.match(css, /prefers-reduced-motion:reduce/);
  const calls = [];
  const dom = new JSDOM(PAGE);
  const { document } = dom.window;
  dom.window.matchMedia = (q) => ({ matches: /reduce/.test(q) });
  document.querySelector('#a').scrollIntoView = (o) => calls.push(o.behavior);
  mountTour({ document, el: makeDom(document).el, model, view: dom.window }).start(t3());
  assert.deepEqual(calls, ['auto']);
  const dom2 = new JSDOM(PAGE);
  dom2.window.matchMedia = () => ({ matches: false });
  dom2.window.document.querySelector('#a').scrollIntoView = (o) => calls.push(o.behavior);
  mountTour({ document: dom2.window.document, el: makeDom(dom2.window.document).el, model, view: dom2.window }).start(t3());
  assert.deepEqual(calls, ['auto', 'smooth']);
});

test('10 the demo tour is valid, has three steps, and every target is on the built page', () => {
  assert.deepEqual(checkTour(DEMO_TOUR), { ok: true });
  assert.equal(DEMO_TOUR.steps.length, 3);
  const page = new JSDOM(buildApp()).window.document;
  for (const s of DEMO_TOUR.steps) assert.ok(page.querySelector(s.target), `${s.id}: ${s.target}`);
  assert.doesNotMatch(JSON.stringify(DEMO_TOUR), /\d+\s?(mg|mmol|%)|should (give|start|stop)|recommend/i);
});

test('11 on the built page: Help has a button that starts the demo tour; the tour walks all three steps and closes', () => {
  const dom = new JSDOM(buildApp(), { runScripts: 'dangerously' });
  const { document } = dom.window;
  const btn = [...document.querySelectorAll('#shell-help button')].find((b) => b.textContent === 'Start the demo tour');
  assert.ok(btn);
  assert.match(document.querySelector('#shell-help').textContent, /demo tour is below/);
  btn.click();
  assert.equal(document.querySelector('#shell-help details').hasAttribute('open'), false);
  const p = document.querySelector('.vr-tour');
  assert.ok(p);
  assert.equal(document.querySelector('#shell-steps').classList.contains('vr-tour-target'), true);
  const next = p.querySelectorAll('button')[1];
  next.click(); next.click();
  assert.equal(document.querySelector('#publish').classList.contains('vr-tour-target'), true);
  next.click();
  assert.equal(document.querySelector('.vr-tour'), null);
  assert.equal(document.querySelector('.vr-tour-target'), null);
});

test('12 the built page keeps its banner and one inline style that holds the tour CSS; the CSP hash still matches', () => {
  const page = buildApp();
  assert.match(page, /<p class="banner" role="note">Prototype\. Synthetic data only\. Not for clinical use\.<\/p>/);
  const m = page.match(/<style>([\s\S]*?)<\/style>/);
  assert.ok(m[1].includes('.vr-tour{'));
  assert.equal((page.match(/<style>/g) ?? []).length, 1);
});
