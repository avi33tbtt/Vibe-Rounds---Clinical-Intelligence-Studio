// U3.1a: the shared design file design/tokens.css. Prototype. Synthetic data only. Not for clinical use.
// Checks: the file is self-contained (strict CSP), every text and control colour pair meets WCAG contrast in BOTH colour modes,
// the shared vocabulary exists, and the Studio page is built from it (CCIS and the EMR take byte copies in U3.1b and U3.1c).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { buildApp } from '../scripts/build-app.js';

const css = readFileSync(new URL('../design/tokens.css', import.meta.url), 'utf8');
const shellCss = readFileSync(new URL('../design/shell.css', import.meta.url), 'utf8'); // U3.2a
const tourCss = readFileSync(new URL('../design/tour.css', import.meta.url), 'utf8'); // U4.3b
const termCss = readFileSync(new URL('../design/term-help.css', import.meta.url), 'utf8'); // U4.8a
const studioCss = readFileSync(new URL('../src/studio-app.css', import.meta.url), 'utf8');

const lin = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
function lum(hex) {
  let h = hex.replace('#', '');
  if (h.length === 3) h = [...h].map((c) => c + c).join('');
  const [r, g, b] = [0, 2, 4].map((i) => lin(parseInt(h.slice(i, i + 2), 16) / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const tokensOf = (text) => Object.fromEntries([...text.matchAll(/--vr-([a-z-]+):(#[0-9a-fA-F]{6}|#[0-9a-fA-F]{3})\b/g)].map((m) => [m[1], m[2]]));

const [lightPart, darkPart] = css.split('@media (prefers-color-scheme:dark){');
const LIGHT = tokensOf(lightPart);
const DARK = { ...LIGHT, ...tokensOf(darkPart.split('\n}')[0]) };

// [foreground, background, minimum ratio]: 4.5 for text, 3 for borders, focus ring and other control parts (WCAG 2.2 AA 1.4.3, 1.4.11).
const PAIRS = [
  ['fg', 'bg', 4.5], ['fg', 'surface', 4.5], ['muted', 'bg', 4.5], ['muted', 'surface', 4.5], ['muted', 'side', 4.5],
  ['accent', 'bg', 4.5], ['accent', 'surface', 4.5], ['on-accent', 'accent', 4.5], ['accent', 'chip', 4.5], ['fg', 'chip', 4.5], ['fg', 'hover', 4.5],
  ['danger', 'surface', 4.5], ['fg', 'danger-bg', 4.5], ['warn-text', 'surface', 4.5], ['warn-fg', 'warn-bg', 4.5],
  ['fg', 'ok-bg', 4.5], ['fg', 'info-bg', 4.5], ['info', 'surface', 4.5],
  ['ok', 'surface', 3], ['danger', 'danger-bg', 3], ['warn', 'warn-bg', 3], ['info', 'info-bg', 3], ['ok', 'ok-bg', 3],
  ['border-strong', 'surface', 3], ['border-strong', 'bg', 3], ['focus', 'bg', 3], ['focus', 'surface', 3],
];

test('1 every text and control colour pair meets its contrast minimum in the light and the dark mode', () => {
  for (const [mode, T] of [['light', LIGHT], ['dark', DARK]]) {
    for (const [a, b, min] of PAIRS) {
      assert.ok(T[a] && T[b], `${mode}: token ${a} or ${b} is missing`);
      const r = ratio(T[a], T[b]);
      assert.ok(r >= min, `${mode}: ${a} ${T[a]} on ${b} ${T[b]} is ${r.toFixed(2)}, needs ${min}`);
    }
  }
});

test('2 the file is self-contained: system fonts, no import, no url(), no external reference, no script-like content', () => {
  const code = css.replace(/\/\*[\s\S]*?\*\//g, ''); // the header comment names the forbidden words on purpose
  assert.doesNotMatch(code, /@import|@font-face|url\s*\(|https?:|\/\/[a-z]|expression\s*\(|javascript:|<\/?[a-z]/i);
  assert.match(css, /--vr-font:system-ui/);
  assert.match(studioCss, /^\/\*/);
  assert.doesNotMatch(studioCss.replace(/\/\*[\s\S]*?\*\//g, ''), /@import|url\s*\(|https?:/i);
});

test('3 the shared vocabulary is there: focus ring, banner, buttons, fields, cards, badges, refusal, table wrapper, reduced motion', () => {
  for (const needle of [':focus-visible', '.banner', 'button.btn-secondary', 'input,select,textarea', '.card', '.badge-ok', '.badge-warn', '.badge-bad', '.badge-info', '.refusal', '.error', '.table-wrap', '.muted', '.sr-only', 'prefers-reduced-motion', 'prefers-color-scheme:dark']) {
    assert.ok(css.includes(needle), `design/tokens.css has no ${needle}`);
  }
  assert.match(css, /:focus-visible\{outline:3px solid var\(--vr-focus\)/);
});

test('4 every var(--vr-x) used anywhere is defined, in the light block', () => {
  const used = new Set([...(css + shellCss + studioCss).matchAll(/var\(--vr-([a-z0-9-]+)\)/g)].map((m) => m[1]));
  const defined = new Set([...lightPart.matchAll(/--vr-([a-z0-9-]+):/g)].map((m) => m[1]));
  for (const u of used) assert.ok(defined.has(u), `--vr-${u} is used but not defined`);
  for (const d of Object.keys(DARK)) assert.ok(defined.has(d), `dark block defines --vr-${d} that the light block lacks`);
});

test('5 the Studio page is built from it: the one inline style holds the shared file first and the CSP hash matches', () => {
  const page = buildApp();
  const m = page.match(/<style>([\s\S]*?)<\/style>/);
  assert.equal(m[1], css + shellCss + tourCss + termCss + studioCss);
  assert.ok(m[1].startsWith('/* Vibe Rounds shared design tokens'));
  assert.ok(page.includes(`style-src 'sha256-${createHash('sha256').update(m[1], 'utf8').digest('base64')}'`));
  assert.equal((page.match(/<style>/g) ?? []).length, 1);
});

test('6 the page keeps its banner, and a hostile-looking token value cannot sneak a second style or script in', () => {
  const page = buildApp();
  assert.match(page, /<p class="banner" role="note">Prototype\. Synthetic data only\. Not for clinical use\.<\/p>/);
  assert.doesNotMatch(css + shellCss + tourCss + termCss + studioCss, /<\/style/i);
});
