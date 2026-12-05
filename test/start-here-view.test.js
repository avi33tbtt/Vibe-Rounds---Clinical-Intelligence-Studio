// Row U4.1a: the "Start here" view. Hostile strings stay text; links are only "#id". Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import jsdom from 'jsdom';
import { mountStartHere } from '../src/start-here-view.js';
import { START_HERE, QUICK_LOOK_TOUR } from '../src/start-here-data.js';
import { buildApp } from '../scripts/build-app.js';

const { JSDOM } = jsdom;
function setup() {
  const dom = new JSDOM('<body><div id="r"></div></body>');
  return { dom, document: dom.window.document, root: dom.window.document.getElementById('r') };
}

test('1 three cards, each with title, sentence and a link; tours not ready say so; no button', () => {
  const { document, root } = setup();
  assert.deepEqual(mountStartHere({ document, root, config: START_HERE, ready: [], onTour() {} }), { ok: true });
  assert.equal(root.querySelector('details.start-here > summary').textContent, 'Start here');
  assert.equal(root.querySelectorAll('[data-card]').length, 3);
  assert.deepEqual([...root.querySelectorAll('h3')].map((h) => h.textContent), ['I record and read cases', 'I build pathways and rules', 'I review and publish']);
  assert.deepEqual([...root.querySelectorAll('a')].map((a) => a.getAttribute('href')), ['#editor', '#publish']);
  assert.equal(root.querySelectorAll('button').length, 0);
  assert.equal(root.querySelectorAll('.muted').length, 3);
});

test('2 a ready tour gets a Start the tour button that calls onTour with its id; the quick look button too', () => {
  const { document, root } = setup();
  const got = [];
  mountStartHere({ document, root, config: START_HERE, ready: ['builder-pathway', QUICK_LOOK_TOUR], onTour: (id) => got.push(id), quick: { id: QUICK_LOOK_TOUR, label: 'Take a quick look at this page' } });
  const btns = [...root.querySelectorAll('button')];
  assert.deepEqual(btns.map((b) => b.textContent), ['Start the tour', 'Take a quick look at this page']);
  btns.forEach((b) => b.click());
  assert.deepEqual(got, ['builder-pathway', 'demo']);
  assert.equal(root.querySelector('[data-card="builder"] button').textContent, 'Start the tour');
});

test('3 hostile title, sentence and quick label stay text: no element, no handler, no script link', () => {
  const { dom, document, root } = setup();
  const h = '<img src=x onerror=alert(1)><script>window.__x=1</script>';
  mountStartHere({ document, root, config: { cards: [{ id: 'a', title: h, summary: h, section: 'editor', tour: 't' }] }, ready: ['t'], onTour() {}, quick: { id: 'q', label: h } });
  assert.equal(root.querySelector('h3').textContent, h);
  assert.equal(root.querySelector('img'), null);
  assert.equal(root.querySelector('script'), null);
  assert.equal(dom.window.__x, undefined);
  assert.equal(root.querySelectorAll('[onerror],[onclick],[style]').length, 0);
  assert.deepEqual([...root.querySelectorAll('a')].map((a) => a.getAttribute('href')), ['#editor']);
});

test('4 bad data draws one plain sentence and no cards, with no hostile text in it', () => {
  const { document, root } = setup();
  const r = mountStartHere({ document, root, config: { cards: [{ id: 'a', title: 'T', summary: 'S', section: 'javascript:alert(1)', tour: null }] } });
  assert.equal(r.ok, false);
  assert.equal(root.querySelectorAll('[data-card]').length, 0);
  assert.doesNotMatch(root.textContent, /javascript/);
  assert.match(root.textContent, /^Card 1 /);
});

test('5 on the built page the cards show, the quick look starts the demo tour, and each link points at a real section', () => {
  const dom = new JSDOM(buildApp(), { runScripts: 'dangerously' });
  const { document } = dom.window;
  assert.equal(document.querySelectorAll('#start-here [data-card]').length, 3);
  for (const a of document.querySelectorAll('#start-here a')) assert.ok(document.querySelector(a.getAttribute('href')), a.getAttribute('href'));
  assert.equal(document.querySelectorAll('#shell-steps a').length, 6, 'the step bar is unchanged');
  assert.equal(document.querySelectorAll('main > section').length, 6, 'the start area is not a step');
  [...document.querySelectorAll('#start-here button')].find((b) => /quick look/.test(b.textContent)).click();
  assert.ok(document.querySelector('.vr-tour'));
  assert.match(buildApp(), /<p class="banner" role="note">Prototype\. Synthetic data only\. Not for clinical use\.<\/p>/);
});
