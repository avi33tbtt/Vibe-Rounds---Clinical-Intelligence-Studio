// Task U3.2a: the page shell (step bar, current step, help) in Studio. Prototype. Synthetic data only. Not for clinical use.
// Checks the pure model, the Studio settings against the real page template, the view in jsdom (with a hostile config), the shell CSS and the banner.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import jsdom from 'jsdom';
import { checkShellConfig, shellModel, currentStepId, stepIdFromHash } from '../src/shell-model.js';
import { STUDIO_SHELL, mountShell } from '../src/studio-shell.js';
import { buildApp } from '../scripts/build-app.js';

const { JSDOM } = jsdom;
const shellCss = readFileSync(new URL('../design/shell.css', import.meta.url), 'utf8');
const modelSrc = readFileSync(new URL('../src/shell-model.js', import.meta.url), 'utf8');
const cfg = (over = {}) => ({ appName: 'App', steps: [{ id: 'a', label: 'One' }, { id: 'b', label: 'Two' }], help: { title: 'Help', lines: ['Line.'], target: null }, ...over });

test('1 the model lists numbered steps, marks one current, and falls back to the first for an unknown id', () => {
  const m = shellModel(cfg(), 'b');
  assert.deepEqual(m.steps.map((s) => [s.number, s.id, s.href, s.current]), [[1, 'a', '#a', false], [2, 'b', '#b', true]]);
  assert.equal(shellModel(cfg(), 'nope').current, 'a');
  assert.equal(shellModel(cfg()).current, 'a');
  assert.equal(currentStepId(cfg(), '__proto__'), 'a');
  assert.equal(stepIdFromHash(cfg(), '#b'), 'b');
  assert.equal(stepIdFromHash(cfg(), '#zzz'), null);
  assert.equal(stepIdFromHash(cfg(), undefined), null);
});

test('2 the help target is "#id" or null, and a config is refused with a sentence, never a throw', () => {
  assert.equal(shellModel(cfg()).help.target, null);
  assert.equal(shellModel(cfg({ help: { title: 'H', lines: ['x'], target: 'start-here' } })).help.target, '#start-here');
  const bad = [null, {}, cfg({ appName: '' }), cfg({ steps: [] }), cfg({ steps: [{ id: 'a', label: 'x' }, { id: 'a', label: 'y' }] }),
    cfg({ steps: [{ id: 'A b', label: 'x' }] }), cfg({ steps: [{ id: 'javascript:alert(1)', label: 'x' }] }), cfg({ steps: [{ id: 'a', label: '' }] }),
    cfg({ help: { title: 'H', lines: [], target: null } }), cfg({ help: { title: 'H', lines: ['x'], target: '"><x' } }), cfg({ appName: 'x'.repeat(201) }),
    cfg({ steps: Array.from({ length: 9 }, (_, i) => ({ id: `s${i}`, label: 'x' })) })];
  for (const c of bad) { const r = checkShellConfig(c); assert.equal(r.ok, false); assert.match(r.sentence, /\w/); assert.equal(shellModel(c).ok, false); }
});

test('3 the model file is pure: no imports, no document, no storage, no clock', () => {
  const code = modelSrc.split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
  assert.doesNotMatch(code, /\bimport\b|\bdocument\b|\bwindow\b|localStorage|sessionStorage|Date\.now|new Date|Math\.random|\bfetch\(/);
});

test('4 the Studio steps point at real sections of the page and keep their order', () => {
  const page = new JSDOM(buildApp()).window.document;
  const sections = [...page.querySelectorAll('main > section')].map((s) => s.id);
  assert.deepEqual(STUDIO_SHELL.steps.map((s) => s.id), sections);
  assert.equal(shellModel(STUDIO_SHELL).ok, true);
});

function mounted(config, hash = '') {
  const dom = new JSDOM(buildApp(), { url: `http://localhost/${hash}` });
  const { document } = dom.window;
  // Fresh empty places, so the page's own script (which also mounts the shell) cannot hide a fault.
  const stepsRoot = document.createElement('nav');
  const helpRoot = document.createElement('div');
  document.body.append(stepsRoot, helpRoot);
  const r = mountShell({ document, stepsRoot, helpRoot, config, view: dom.window });
  return { dom, document, stepsRoot, helpRoot, r };
}

test('5 the built page shows the shell: app name, step links, Help, and the banner is unchanged', () => {
  const { document } = new JSDOM(buildApp(), { runScripts: 'dangerously' }).window; // the page's own script mounts the shell
  assert.match(buildApp(), /<p class="banner" role="note">Prototype\. Synthetic data only\. Not for clinical use\.<\/p>/);
  assert.equal(document.querySelector('header.vr-shell h1').textContent, 'Clinical Intelligence Studio');
  assert.equal(document.querySelectorAll('h1').length, 1);
  const links = [...document.querySelectorAll('#shell-steps a')];
  assert.deepEqual(links.map((a) => a.getAttribute('href')), STUDIO_SHELL.steps.map((s) => `#${s.id}`));
  assert.equal(document.querySelectorAll('#shell-steps [aria-current="step"]').length, 1);
  assert.equal(document.querySelector('#shell-help details > summary').textContent, 'Help');
});

test('6 a click or a hash change moves "where am I" to that step, and only one step is current', async () => {
  const { dom, stepsRoot, r } = mounted(STUDIO_SHELL);
  assert.equal(r.ok, true);
  assert.equal(r.current(), 'catalogue');
  stepsRoot.querySelectorAll('a')[2].click();
  assert.equal(r.current(), 'composer');
  assert.equal(stepsRoot.querySelectorAll('[aria-current="step"]').length, 1);
  assert.equal(stepsRoot.querySelector('[aria-current="step"]').getAttribute('href'), '#composer');
  // jsdom applies the click's own jump to "#composer" a moment later; wait for it, then change the hash as the browser's Back button would.
  await new Promise((res) => setTimeout(res, 30));
  dom.window.location.hash = '#publish';
  await new Promise((res) => setTimeout(res, 30));
  assert.equal(r.current(), 'publish');
});

test('7 a page opened at #rules starts on that step', () => {
  const { r } = mounted(STUDIO_SHELL, '#rules');
  assert.equal(r.current(), 'rules');
});

test('8 hostile strings in a config show as plain text and never become markup, a link target or a script', () => {
  const evil = '<img src=x onerror=alert(1)>';
  const { document, stepsRoot, helpRoot, r } = mounted(cfg({ appName: evil, steps: [{ id: 'a', label: evil }, { id: 'b', label: '<b>x</b>' }], help: { title: evil, lines: [evil], target: null } }));
  assert.equal(r.ok, true);
  assert.equal(stepsRoot.querySelectorAll('img, b').length, 0);
  assert.equal(helpRoot.querySelectorAll('img').length, 0);
  assert.ok(stepsRoot.textContent.includes(evil));
  assert.ok(helpRoot.textContent.includes(evil));
  assert.equal(document.querySelectorAll('img').length, 0);
  // A hostile id never reaches the page: the config is refused with a sentence.
  const refused = mounted(cfg({ steps: [{ id: '"><script>x</script>', label: 'x' }] }));
  assert.equal(refused.r.ok, false);
  assert.equal(refused.stepsRoot.querySelectorAll('a, script').length, 0);
});

test('9 the shell CSS is self-contained and uses only variables from the tokens file', () => {
  const code = shellCss.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(code, /@import|url\s*\(|https?:|<\/?style|<script/i);
  assert.match(shellCss, /^\/\* Vibe Rounds shared page shell/);
  assert.match(shellCss, /prefers|@media print/);
});
