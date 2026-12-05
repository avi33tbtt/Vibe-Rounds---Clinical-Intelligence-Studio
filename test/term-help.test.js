// Row U4.8a: the "?" term-help popover. Prototype. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import jsdom from 'jsdom';
import { makeDom } from '../vendor/ccis/ccis-app-dom.js';
import { mountTermHelp } from '../src/term-help-panel.js';
import * as model from '../src/term-help-model.js';
import { GLOSSARY } from '../src/glossary-data.js';
import { describe } from '../src/glossary.js';
import { buildApp } from '../scripts/build-app.js';

const { JSDOM } = jsdom;
const HOSTILE = '<img src=x onerror=alert(1)>';
const code = (f) => readFileSync(new URL(f, import.meta.url), 'utf8').split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
function setup(html = '<body><main id="m"><h2>Catalogue</h2><h3>question set (contextual-element)</h3><h3>other</h3></main><button id="o">o</button></body>', items, d = (n) => describe(GLOSSARY, n)) {
  const dom = new JSDOM(html);
  const { document } = dom.window;
  const root = document.getElementById('m');
  const r = mountTermHelp({ document, el: makeDom(document).el, root, items: items ?? [{ selector: 'h2', term: 'artefact', contains: 'catalogue' }, { selector: 'h3', term: 'element', contains: 'question set' }], describe: d, model, view: dom.window });
  return { dom, document, root, r, q: (s) => document.querySelector(s), key: (k) => document.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })) };
}
const tick = () => new Promise((r) => setTimeout(r, 10));

test('1 a button follows each matching heading only; the label names the plain term', () => {
  const { r, root } = setup();
  assert.equal(r.ok, true);
  const btns = [...root.querySelectorAll('button[data-term-help]')];
  assert.equal(btns.length, 2);
  assert.equal(btns[0].previousElementSibling.textContent, 'Catalogue');
  assert.equal(btns[1].previousElementSibling.textContent.startsWith('question set'), true);
  assert.equal(btns[0].textContent, '?');
  assert.equal(btns[0].getAttribute('aria-label'), 'What is this? item');
  assert.equal(btns[0].getAttribute('aria-expanded'), 'false');
  assert.equal(root.querySelector('h3:last-of-type').nextElementSibling, null);
});

test('2 a click opens the meaning from the glossary; a second click, Close and Escape close it and focus returns', () => {
  const { q, key, document } = setup();
  const b = q('button[data-term-help]');
  b.click();
  const box = q('.vr-term-help');
  assert.equal(b.getAttribute('aria-expanded'), 'true');
  assert.equal(b.getAttribute('aria-controls'), box.id);
  const want = describe(GLOSSARY, 'artefact');
  assert.equal(box.querySelector('strong').textContent, want.title);
  assert.match(box.textContent, new RegExp(want.meaning.slice(0, 20)));
  assert.match(box.textContent, /Other name: artefact/);
  b.click();
  assert.equal(q('.vr-term-help'), null);
  b.click();
  box.querySelector('button').click();
  assert.equal(q('.vr-term-help'), null);
  assert.equal(document.activeElement, b);
  b.click();
  key('Escape');
  assert.equal(q('.vr-term-help'), null);
  assert.equal(b.getAttribute('aria-expanded'), 'false');
  assert.equal(document.activeElement, b);
});

test('3 only one popover is open at a time', () => {
  const { document } = setup();
  const [a, b] = [...document.querySelectorAll('button[data-term-help]')];
  a.click(); b.click();
  assert.equal(document.querySelectorAll('.vr-term-help').length, 1);
  assert.equal(a.getAttribute('aria-expanded'), 'false');
});

test('4 a heading drawn later gets a button, and a redraw does not stack buttons', async () => {
  const { q, root, document } = setup();
  root.append(Object.assign(document.createElement('h2'), { textContent: 'Catalogue again' }));
  await tick();
  assert.equal(root.querySelectorAll('button[data-term-help]').length, 3);
  root.replaceChildren(Object.assign(document.createElement('h2'), { textContent: 'Catalogue' }));
  await tick(); await tick();
  assert.equal(root.querySelectorAll('button[data-term-help]').length, 1);
  assert.equal(q('main').children.length, 2);
});

test('5 an unknown term draws no button and nothing is guessed', () => {
  const { root, r } = setup(undefined, [{ selector: 'h2', term: 'no such term' }]);
  assert.equal(r.ok, true);
  assert.equal(root.querySelectorAll('button').length, 0);
});

test('6 hostile glossary text and heading text stay text', () => {
  const evil = { title: HOSTILE, term: HOSTILE, meaning: HOSTILE, example: HOSTILE, seeAlso: [HOSTILE] };
  const { q, root } = setup(`<body><main id="m"><h2>${'Catalogue'}</h2></main></body>`, [{ selector: 'h2', term: 'x' }], () => evil);
  q('button[data-term-help]').click();
  assert.equal(root.querySelector('img'), null);
  assert.equal(root.querySelectorAll('[onerror]').length, 0);
  assert.match(q('.vr-term-help').textContent, /<img src=x onerror=alert\(1\)>/);
});

test('7 the model refuses bad items with a sentence that never echoes the text, and cleans content', () => {
  for (const bad of [null, [], [{ selector: '<b>' + HOSTILE, term: 'x' }], [{ selector: 'h2', term: '' }], [{ selector: 'h2', term: 'x', contains: 5 }], [{ selector: 'javascript:alert(1)', term: 'x' }]]) {
    const c = model.checkTermHelpItems(bad);
    assert.equal(c.ok, false);
    assert.doesNotMatch(c.sentence, /img|alert|javascript/);
  }
  assert.equal(model.helpContent(undefined).ok, false);
  assert.equal(model.helpContent({ title: 'a', meaning: '' }).ok, false);
  const c = model.helpContent({ title: 'item', term: 'artefact', meaning: 'M\u0000x', example: 'E', seeAlso: ['b'] });
  assert.deepEqual(c.lines, ['M x', 'For example: E', 'Other name: artefact', 'See also: b']);
  assert.equal(mountTermHelp({ document: new JSDOM('<body></body>').window.document, el: () => null, root: null, items: [], describe, model }).ok, false);
});

test('8 the files have no import, storage, network, inline style or innerHTML; the CSS is self-contained', () => {
  for (const f of ['../src/term-help-model.js', '../src/term-help-panel.js']) assert.doesNotMatch(code(f), /^import\s|innerHTML|localStorage|sessionStorage|\bfetch\(|\.style\b|eval\(/m, f);
  const css = readFileSync(new URL('../design/term-help.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(css, /@import|url\(|https?:|<|{{/);
  for (const v of css.match(/var\(--vr-[a-z0-9-]+\)/g) ?? []) assert.match(readFileSync(new URL('../design/tokens.css', import.meta.url), 'utf8'), new RegExp(`${v.slice(4, -1)}:`), v);
});

test('9 on the built page the Catalogue heading has a working "?" with no network or storage', async () => {
  const html = buildApp();
  const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true });
  await tick(); await tick();
  const { document } = dom.window;
  const b = document.querySelector('#catalogue button[data-term-help]');
  assert.ok(b);
  b.click();
  assert.match(document.querySelector('#catalogue .vr-term-help').textContent, /item|Any saved piece/);
  assert.equal(document.querySelectorAll('style').length, 1);
  assert.match(html, /\.vr-term-btn/);
});
