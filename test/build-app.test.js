// Row F3: pure SHA-256, the esbuild pipeline and the strict CSP page. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { createHash as nodeHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { sha256Hex, createHash } from '../src/sha256.js';
import { buildApp, bundleScript, CSP_DIRECTIVES } from '../scripts/build-app.js';

const rd = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const page = rd('index.html');
const b64 = (t) => nodeHash('sha256').update(t, 'utf8').digest('base64');
const inline = (tag) => page.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`))[1];

test('1 sha256Hex and createHash equal node:crypto on standard, multi-block and non-ASCII input', () => {
  const inputs = ['', 'abc', 'abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq', 'a'.repeat(1000), 'a'.repeat(55), 'a'.repeat(56), 'a'.repeat(64), 'créatinine µmol/L \u{1F9EA}'];
  for (const t of inputs) {
    const want = nodeHash('sha256').update(t, 'utf8').digest('hex');
    assert.equal(sha256Hex(t), want);
    assert.equal(createHash('sha256').update(t, 'utf8').digest('hex'), want);
  }
  assert.throws(() => createHash('md5'));
});

test('2 index.html equals a fresh build and --check passes', () => {
  assert.equal(buildApp(), page);
  assert.match(execFileSync('node', ['scripts/build-app.js', '--check'], { cwd: new URL('../', import.meta.url), encoding: 'utf8' }), /up to date/);
});

test('3 the CSP hashes equal the SHA-256 of the inline script and style, and every other fetch directive is none', () => {
  const csp = page.match(/Content-Security-Policy" content="([^"]*)"/)[1];
  assert.ok(csp.includes(`script-src 'sha256-${b64(inline('script'))}'`));
  assert.ok(csp.includes(`style-src 'sha256-${b64(inline('style'))}'`));
  assert.ok(csp.startsWith("default-src 'none';"));
  for (const d of CSP_DIRECTIVES.slice(1)) assert.ok(csp.includes(`${d} 'none'`), d);
  assert.ok(csp.includes("script-src-attr 'none'") && csp.includes("style-src-attr 'none'"));
  assert.doesNotMatch(csp, /unsafe|\*|https?:/);
});

test('4 the page has one inline script and one inline style, no external reference and no event attribute', () => {
  assert.equal((page.match(/<script/g) ?? []).length, 1);
  assert.doesNotMatch(page, /<script[^>]*\ssrc=/i);
  assert.doesNotMatch(page, /<link\b|<iframe|<img\b|<form\b/i);
  assert.doesNotMatch(page.replace(inline('script'), '').replace(inline('style'), ''), /\son[a-z]+\s*=/i);
});

test('5 the bundle has no node:crypto import, require call or storage API', () => {
  const s = bundleScript();
  assert.doesNotMatch(s, /node:crypto|__require|\brequire\(\s*["'`]/);
  assert.doesNotMatch(s.replace(/\/\/.*$/gm, ''), /\b(localStorage|sessionStorage|indexedDB)\b/);
  assert.ok(s.includes('sha256Hex'));
});

test('6 the banner is the first visible text of the page', () => {
  const body = page.slice(page.indexOf('<body>'));
  assert.match(body, /^<body>\s*<p class="banner" role="note">Prototype\. Synthetic data only\. Not for clinical use\.<\/p>/);
});

test('7 a tampered copy fails --check and writes nothing', () => {
  const f = join(mkdtempSync(join(tmpdir(), 'studio-')), 'index.html');
  writeFileSync(f, `${page} `);
  const r = spawnSync('node', ['scripts/build-app.js', '--check', '--out', f], { cwd: new URL('../', import.meta.url), encoding: 'utf8' });
  assert.equal(r.status, 1);
  assert.equal(readFileSync(f, 'utf8'), `${page} `);
});

test('8 the build script and src/sha256.js have no network, clock or randomness', () => {
  for (const p of ['scripts/build-app.js', 'src/sha256.js', 'src/studio-app.js']) {
    const src = rd(p).replace(/^\s*\/\/.*$/gm, '');
    for (const bad of [/\bDate\b/, /Math\.random/, /\bfetch\b/, /node:(?:https?|net|dns)/, /randomBytes|randomUUID|getRandomValues/, /\beval\b/]) assert.doesNotMatch(src, bad, `${p} ${bad}`);
  }
});
