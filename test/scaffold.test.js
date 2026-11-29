// Row F1: the repo scaffold. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const rd = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const pkg = () => JSON.parse(rd('package.json'));
const BANNER = 'Prototype. Synthetic data only. Not for clinical use.';

test('1 package fields: private ES module, Node 22 or newer, version 0.0.0', () => {
  const p = pkg();
  assert.equal(p.name, 'clinical-intelligence-studio');
  assert.equal(p.version, '0.0.0');
  assert.equal(p.private, true);
  assert.equal(p.type, 'module');
  assert.equal(p.engines.node, '>=22');
});

test('2 the test script is node --test', () => {
  assert.equal(pkg().scripts.test, 'node --test');
});

test('3 only the pinned esbuild, jsdom and puppeteer-core devDependencies (puppeteer-core is F32)', () => {
  const p = pkg();
  for (const k of ['dependencies', 'optionalDependencies', 'peerDependencies']) assert.equal(p[k], undefined, k);
  assert.deepEqual(p.devDependencies, { esbuild: '0.28.2', jsdom: '31.0.1', 'puppeteer-core': '25.18.1' });
});

test('4 CI runs npm test on Node 22 with read-only permissions', () => {
  const ci = rd('.github/workflows/ci.yml');
  assert.match(ci, /node-version: 22/);
  assert.match(ci, /run: npm ci/);
  assert.match(ci, /run: npm test/);
  assert.match(ci, /permissions:\n  contents: read/);
  assert.doesNotMatch(ci, /secrets\.|deploy/i);
});

test('5 the README starts with the title and the banner and links the three docs', () => {
  const r = rd('README.md').split('\n');
  assert.match(r[0], /^# /);
  assert.ok(r.slice(0, 4).includes(`${BANNER} Nothing here has had clinical review.`) || r.slice(0, 4).some((l) => l.startsWith(BANNER)));
  const text = r.join('\n');
  for (const l of ['STUDIO_TASK_TRACKER.md', 'plan-chunks/01-core.md', 'DECISIONS.md']) assert.ok(text.includes(`](${l})`), l);
});

test('6 .gitignore has node_modules/ and CHANGELOG.md has Unreleased', () => {
  assert.match(rd('.gitignore'), /^node_modules\/$/m);
  assert.match(rd('CHANGELOG.md'), /^## Unreleased$/m);
});

test('7 the new files name no network address except the repo links and Actions uses lines', () => {
  for (const f of ['README.md', 'CHANGELOG.md', 'package.json', '.github/workflows/ci.yml']) {
    const urls = rd(f).match(/https?:\/\/[^\s)]+/g) ?? [];
    for (const u of urls) assert.match(u, /^https:\/\/github\.com\/avi33tbtt\//, `${f}: ${u}`);
  }
});

test('8 this test file has no clock, network or randomness', () => {
  const src = rd('test/scaffold.test.js').replace(/\/\/.*$/gm, '');
  const bad = [/\bDate\b/, /Math\.random/, /\bfetch\b/, /\beval\b/, /\brequire\(/];
  for (const b of bad) assert.doesNotMatch(src.replace(/const bad = .*\n/, ''), b);
});
