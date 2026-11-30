// Task U0.4: the pin agreement check. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  parseStudioPin, parseEmrContracts, parseEmrVendor, parseMarketplaceCi, comparePins, compareFiles,
  renderTable, parseArgs, sha256Hex, short, main,
} from '../scripts/check-pins.js';

const A = 'a'.repeat(40);
const B = 'b'.repeat(40);

test('1 parsers read the four pin formats into one row shape', () => {
  const s = parseStudioPin(JSON.stringify({ commit: A, ccisVersion: '0.1.0', files: [{ path: 'x.js', sha256: 'h1' }] }));
  assert.deepEqual([s.commit, s.version, s.files], [A, '0.1.0', { 'x.js': 'h1' }]);
  const c = parseEmrContracts(JSON.stringify({ commit: A, standard: '0.2.0', files: { 'a.schema.json': 'h2' } }));
  assert.deepEqual(c.files, { 'ccis/schemas/a.schema.json': 'h2' });
  const v = parseEmrVendor(JSON.stringify({ commit: B, files: { 'ccis-bind.js': 'h3' } }));
  assert.deepEqual([v.commit, v.files], [B, { 'ccis-bind.js': 'h3' }]);
  const m = parseMarketplaceCi(`env:\n  # note\n  CCIS_SHA: ${A.toUpperCase()}   # pinned\n`);
  assert.equal(m.commit, A);
  assert.equal(m.files, null);
});

test('2 a missing or malformed commit is a problem, never a silent pass', () => {
  assert.equal(parseMarketplaceCi('env:\n  OTHER: 1\n').commit, null);
  const rows = [{ where: 'Market  ci.yml', commit: null }, { where: 'Studio  PIN', commit: 'abc123' }];
  const r = comparePins(rows, A);
  assert.equal(r.agree, false);
  assert.equal(r.problems.length, 2);
  assert.equal(comparePins([{ where: 'x', commit: A }], 'nope').agree, false);
});

test('3 all pins equal to the reference agree; one different pin does not', () => {
  assert.equal(comparePins([{ where: 'a', commit: A }, { where: 'b', commit: A }], A).agree, true);
  const r = comparePins([{ where: 'a', commit: A }, { where: 'b', commit: B }], A);
  assert.equal(r.agree, false);
  assert.match(r.problems[0], /b: names bbbbbbb, reference is aaaaaaa/);
});

test('4 compareFiles counts identical, changed and gone files by SHA-256', () => {
  const store = { 'same.js': Buffer.from('one'), 'diff.js': Buffer.from('new') };
  const files = { 'same.js': sha256Hex('one'), 'diff.js': sha256Hex('old'), 'gone.js': sha256Hex('x') };
  const r = compareFiles(files, (p) => store[p] ?? null);
  assert.deepEqual([r.total, r.same, r.different, r.missing], [3, 1, ['diff.js'], ['gone.js']]);
});

test('5 renderTable gives plain and markdown forms and escapes pipes', () => {
  const rows = [
    { where: 'Studio  x', commit: B, behind: 1, ancestor: true, files: { total: 2, same: 1, different: ['a'], missing: [] } },
    { where: 'CCIS    y', commit: A, behind: 0, ancestor: true, files: null },
  ];
  const plain = renderTable(rows, { refCommit: A });
  assert.match(plain.join('\n'), /1 commit behind/);
  assert.match(plain.join('\n'), /this is the reference/);
  const md = renderTable(rows, { refCommit: A, markdown: true });
  assert.ok(md[0].startsWith('| Where'));
  assert.match(md[1], /^\|---\|---\|---\|---\|$/);
  assert.equal(short(A), 'aaaaaaa');
  assert.match(renderTable([{ where: 'a|b', commit: A, files: null }], { refCommit: A, markdown: true })[2], /a\\\|b/);
});

test('6 parseArgs accepts known options and rejects the rest', () => {
  assert.deepEqual(parseArgs(['--markdown', '--ref', 'abc']), { markdown: true, ref: 'abc' });
  assert.throws(() => parseArgs(['--nope']), /unknown option/);
  assert.throws(() => parseArgs(['--root']), /needs a value/);
});

// ---- end to end on a throwaway four-repo layout with a real git history for CCIS ----

function layout({ marketSha, studioSha, emrSha }) {
  const root = mkdtempSync(join(tmpdir(), 'pins-'));
  const mk = (p, text) => { mkdirSync(join(root, p, '..'), { recursive: true }); writeFileSync(join(root, p), text); };
  const env = { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' };
  const g = (...a) => execFileSync('git', ['-C', join(root, 'CCIS'), ...a], { env, encoding: 'utf8' }).trim();
  mkdirSync(join(root, 'CCIS'), { recursive: true });
  g('init', '-q');
  writeFileSync(join(root, 'CCIS', 'ccis-sdk.js'), 'v1');
  g('add', '.'); g('commit', '-q', '-m', 'one');
  const first = g('rev-parse', 'HEAD');
  writeFileSync(join(root, 'CCIS', 'ccis-sdk.js'), 'v2');
  g('commit', '-q', '-am', 'two');
  const head = g('rev-parse', 'HEAD');
  const pick = (v) => (v === 'head' ? head : v === 'first' ? first : v);
  mk('Studio/vendor/ccis/PIN.json', JSON.stringify({ commit: pick(studioSha), ccisVersion: '0.1.0', files: [{ path: 'ccis-sdk.js', sha256: sha256Hex(studioSha === 'head' ? 'v2' : 'v1') }] }));
  mk('EMR/contracts/SOURCE.json', JSON.stringify({ commit: pick(emrSha), standard: '0.2.0', files: {} }));
  mk('EMR/vendor/ccis/SOURCE.json', JSON.stringify({ commit: pick(emrSha), files: { 'ccis-sdk.js': sha256Hex(emrSha === 'head' ? 'v2' : 'v1') } }));
  mk('Marketplace/.github/workflows/ci.yml', `env:\n  CCIS_SHA: ${pick(marketSha)}\n`);
  return { root, studio: join(root, 'Studio'), first, head };
}
const run = (l) => { const lines = []; const code = main(['--root', l.root, '--studio', l.studio, '--ccis', join(l.root, 'CCIS'), '--emr', join(l.root, 'EMR'), '--marketplace', join(l.root, 'Marketplace')], (s) => lines.push(s)); return { code, text: lines.join('\n') }; };

test('7 end to end: all four on CCIS HEAD exits 0 and says AGREE', () => {
  const l = layout({ marketSha: 'head', studioSha: 'head', emrSha: 'head' });
  try { const r = run(l); assert.equal(r.code, 0, r.text); assert.match(r.text, /^AGREE/m); } finally { rmSync(l.root, { recursive: true, force: true }); }
});

test('8 end to end: one old pin exits 1, names the lag and the changed file count', () => {
  const l = layout({ marketSha: 'head', studioSha: 'first', emrSha: 'head' });
  try {
    const r = run(l);
    assert.equal(r.code, 1, r.text);
    assert.match(r.text, /1 commit behind/);
    assert.match(r.text, /0 of 1 files identical; changed: 1/);
    assert.match(r.text, /^DISAGREE/m);
  } finally { rmSync(l.root, { recursive: true, force: true }); }
});

test('9 end to end: a missing checkout or pin file exits 2 with a plain message', () => {
  const lines = [];
  assert.equal(main(['--root', join(tmpdir(), 'no-such-folder-xyz')], (s) => lines.push(s)), 2);
  assert.match(lines.join('\n'), /could not find/);
  const l = layout({ marketSha: 'head', studioSha: 'head', emrSha: 'head' });
  try { rmSync(join(l.studio, 'vendor', 'ccis', 'PIN.json')); const r = run(l); assert.equal(r.code, 2); assert.match(r.text, /cannot find/); } finally { rmSync(l.root, { recursive: true, force: true }); }
});

test('10 hostile text in a pin file cannot break the output or the verdict', () => {
  const rows = [{ where: 'Studio  x', commit: '<img src=x onerror=1>', files: null }];
  const r = comparePins(rows, A);
  assert.equal(r.agree, false);
  assert.match(r.problems[0], /no valid 40-character commit/);
});
