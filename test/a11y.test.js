// Plan row U3.8a: automated accessibility checks on the built Studio page (jsdom; no axe-core until D-U5 is answered).
// What jsdom cannot see (real focus order, 200% zoom, screen readers) is in docs/A11Y-CHECKLIST.md. Synthetic data only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { buildApp } from '../scripts/build-app.js';

const html = buildApp();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// The built page with the built-in sample loaded and a share package built, so the later screens have controls too.
async function loaded() {
  const dom = new JSDOM(html, { runScripts: 'dangerously' });
  const d = dom.window.document;
  const press = async (name) => { const b = [...d.querySelectorAll('button')].find((x) => x.textContent === name); assert.ok(b, name); b.click(); await wait(120); };
  await press('Load the built-in sample');
  await press('Build share package');
  return d;
}

const said = (el) => (el ? el.textContent.trim() : '');
function accessibleName(d, c) {
  const labelled = (c.getAttribute('aria-labelledby') || '').split(/\s+/).filter(Boolean).map((id) => said(d.getElementById(id))).join(' ').trim();
  if (labelled) return labelled;
  const aria = (c.getAttribute('aria-label') || '').trim();
  if (aria) return aria;
  const labels = [...(c.labels || [])].map(said).join(' ').trim();
  if (labels) return labels;
  if (c.tagName === 'BUTTON' || c.tagName === 'SUMMARY' || c.tagName === 'A') return said(c);
  return '';
}
const where = (c) => `${c.tagName.toLowerCase()}${c.type ? `[${c.type}]` : ''} in #${c.closest('[id]')?.id ?? '?'}`;

test('1 the page names its language and title, allows zoom, and keeps the synthetic-data banner', async () => {
  const d = await loaded();
  assert.ok(d.documentElement.lang);
  assert.ok(d.title.trim());
  const vp = d.querySelector('meta[name="viewport"]')?.getAttribute('content') ?? '';
  assert.doesNotMatch(vp, /user-scalable\s*=\s*(no|0)|maximum-scale\s*=\s*1(\.0)?\b/);
  assert.match(d.querySelector('.banner').textContent, /not for clinical use/i);
});

test('2 every input, select, textarea, button, link and summary has a name', async () => {
  const d = await loaded();
  const controls = [...d.querySelectorAll('input:not([type=hidden]),select,textarea,button,summary,a[href]')];
  assert.ok(controls.length > 20, `only ${controls.length} controls seen`);
  const bad = controls.filter((c) => accessibleName(d, c) === '').map(where);
  assert.deepEqual(bad, []);
});

test('3 keyboard: no positive tabindex, no click-only div or span, no repeated id', async () => {
  const d = await loaded();
  assert.deepEqual([...d.querySelectorAll('[tabindex]')].filter((e) => Number(e.getAttribute('tabindex')) > 0).map(where), []);
  assert.equal(d.querySelectorAll('[onclick],div[role=button],span[role=button],a:not([href])').length, 0);
  const ids = [...d.querySelectorAll('[id]')].map((e) => e.id);
  assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), []);
});

test('4 one h1, and the focus ring is never removed', async () => {
  const d = await loaded();
  assert.equal(d.querySelectorAll('h1').length, 1);
  const css = d.querySelector('style').textContent;
  assert.match(css, /:focus-visible\{outline:3px solid var\(--vr-focus\)/);
  const screen = css.replace(/@media print\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, ''); // print rules do not affect the keyboard
  assert.doesNotMatch(screen, /outline\s*:\s*(none|0)\s*[;}!]/);
});

test('5 status badges carry words, not colour alone', async () => {
  const d = await loaded();
  for (const b of d.querySelectorAll('.badge')) assert.match(b.textContent, /[A-Za-z]{2,}/);
});

test('6 the shared checklist exists and names all three apps', () => {
  const t = readFileSync('docs/A11Y-CHECKLIST.md', 'utf8');
  for (const w of ['WCAG 2.2 AA', 'Studio', 'CCIS', 'EMR', 'Keyboard', '200%']) assert.ok(t.includes(w), w);
});
