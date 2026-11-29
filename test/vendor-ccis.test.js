// Row F2: vendor/ccis is a byte-for-byte copy of CCIS at a pinned commit. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, posix } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { buildPin, verifyPin, parseImports, sha256Hex, NOT_COPIED } from '../scripts/vendor-ccis.js';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const VENDOR = join(ROOT, 'vendor', 'ccis');
const pin = JSON.parse(readFileSync(join(VENDOR, 'PIN.json'), 'utf8'));
const walk = (dir, base = dir) => readdirSync(dir).sort().flatMap((n) => {
  const f = join(dir, n);
  return statSync(f).isDirectory() ? walk(f, base) : [f.slice(base.length + 1).split('\\').join('/')];
});
const vendored = () => Object.fromEntries(walk(VENDOR).filter((p) => !NOT_COPIED.includes(p)).map((p) => [p, readFileSync(join(VENDOR, p))]));
const text = (p) => readFileSync(join(VENDOR, p), 'utf8');

test('1 every vendored file matches its PIN.json size and SHA-256, and nothing is missing or extra', () => {
  assert.deepEqual(verifyPin(pin, vendored()), []);
  assert.ok(pin.files.length > 0 && pin.files.length <= 40);
});

test('2 PIN.json has a 40-character commit, the CCIS repo and sorted unique paths', () => {
  assert.match(pin.commit, /^[0-9a-f]{40}$/);
  assert.equal(pin.repo, 'https://github.com/avi33tbtt/Vibe-Rounds---CCIS');
  assert.ok(typeof pin.ccisVersion === 'string' && pin.ccisVersion.length > 0);
  const paths = pin.files.map((f) => f.path);
  assert.deepEqual(paths, [...paths].sort());
  assert.equal(new Set(paths).size, paths.length);
  assert.match(text('README.md'), /Prototype\. Synthetic data only\. Not for clinical use\./);
});

test('3 the closure is complete: every relative import in a vendored file resolves inside vendor/ccis', () => {
  const have = new Set(pin.files.map((f) => f.path));
  for (const f of pin.files.filter((x) => x.path.endsWith('.js'))) {
    for (const spec of parseImports(text(f.path))) {
      if (spec === 'node:crypto') continue;
      assert.ok(spec.startsWith('./') || spec.startsWith('../'), `${f.path}: ${spec}`);
      assert.ok(have.has(posix.normalize(posix.join(posix.dirname(f.path), spec))), `${f.path}: ${spec}`);
    }
  }
});

test('4 no vendored file imports anything but relative paths and node:crypto', () => {
  const allowed = new Set(['node:crypto']);
  for (const f of pin.files.filter((x) => x.path.endsWith('.js'))) {
    for (const spec of parseImports(text(f.path))) assert.ok(allowed.has(spec) || /^\.\.?\//.test(spec), `${f.path}: ${spec}`);
  }
});

test('5 smoke: the vendored SDK builds an element and the vendored validator reads it', async () => {
  const { element } = await import(new URL('../vendor/ccis/ccis-sdk-element.js', import.meta.url));
  const { validateArtefact } = await import(new URL('../vendor/ccis/ccis-validator.js', import.meta.url));
  const doc = element({
    manifest: { id: 'demo.element', name: 'Demo element', type: 'contextual-element', version: '0.1.0', publisher: { name: 'Synthetic test publisher' }, standard: { version: '0.1.0' }, status: 'draft' },
    intent: { purpose: 'Demonstration.', setting: 'Any.', population: 'Synthetic.', exclusions: [], rationale: 'Demonstration only.' },
    fields: [{ key: 'demoKey', label: 'Demo label', type: 'string', cardinality: { min: 0, max: 1 }, epistemic: ['absent'], sourceClasses: ['clinician-entered'] }],
    provenance: { origin: 'Demonstration', basis: 'None' },
  });
  assert.equal(doc.manifest.id, 'demo.element');
  const result = validateArtefact(doc);
  assert.equal(result.layers.syntax.outcome, 'passed');
  assert.ok(Object.keys(result.layers).length >= 8);
});

test('6 the pure verify function catches a changed byte, a missing file and an extra file', () => {
  const files = { 'a.js': Buffer.from('export const a = 1;\n'), 'b.js': Buffer.from('export const b = 2;\n') };
  const p = buildPin({ commit: 'a'.repeat(40), ccisVersion: '0.0.0', files });
  assert.deepEqual(verifyPin(p, files), []);
  assert.deepEqual(verifyPin(p, { ...files, 'a.js': Buffer.from('export const a = 2;\n') }), ['changed: a.js']);
  assert.deepEqual(verifyPin(p, { 'a.js': files['a.js'] }), ['missing: b.js']);
  assert.deepEqual(verifyPin(p, { ...files, 'c.js': Buffer.from('x') }), ['extra: c.js']);
  assert.equal(p.files[0].sha256, sha256Hex(files['a.js']));
});

test('7 the script source has no network, clock or randomness', () => {
  const src = readFileSync(join(ROOT, 'scripts', 'vendor-ccis.js'), 'utf8').replace(/^\s*\/\/.*$/gm, '');
  for (const bad of [/\bDate\b/, /Math\.random/, /\bfetch\b/, /node:(?:https?|net|dgram|dns)/, /\brandomUUID|randomBytes/, /\beval\b/]) assert.doesNotMatch(src, bad);
});

test('8 with CCIS_CHECKOUT set, the vendored files equal that checkout at the pinned commit (skipped otherwise)', { skip: !process.env.CCIS_CHECKOUT }, () => {
  const co = process.env.CCIS_CHECKOUT;
  assert.ok(existsSync(co));
  assert.equal(execFileSync('git', ['rev-parse', 'HEAD'], { cwd: co, encoding: 'utf8' }).trim(), pin.commit);
  for (const f of pin.files) assert.equal(sha256Hex(readFileSync(join(co, f.path))), f.sha256, f.path);
});
