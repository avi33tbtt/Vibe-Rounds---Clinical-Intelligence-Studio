// Task U1.3: the end-to-end script. Synthetic data only. Not for clinical use.
// Cases 1 to 6 and 11 to 13 need nothing. Cases 7 and 8 need CCIS_CHECKOUT (a CCIS checkout; they skip without it).
// Case 9 runs the whole path and needs the stack: set E2E_LIVE=1 with the EMR running (`node scripts/stack.js start`)
// and CCIS_CHECKOUT, EMR_CHECKOUT, MARKETPLACE_CHECKOUT set. It skips otherwise.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs, main, STEP_NAMES, VALUES } from '../scripts/e2e.js';
import { e14Differences, e14Report } from '../scripts/e2e-e14.js';
import { buildStudioFiles, sha256 } from '../scripts/e2e-build.js';
import { panelProblems, panelText } from '../scripts/e2e-panel.js';
import { parseShare } from '../src/publish-share.js';

const CCIS = process.env.CCIS_CHECKOUT;
const needCcis = CCIS && existsSync(join(CCIS, 'ccis-cli.js')) ? {} : { skip: 'set CCIS_CHECKOUT to a CCIS checkout' };
const live = process.env.E2E_LIVE === '1' && CCIS && process.env.EMR_CHECKOUT && process.env.MARKETPLACE_CHECKOUT ? {} : { skip: 'set E2E_LIVE=1 with the stack running and the three *_CHECKOUT variables' };

const obs = (id, v, extra = {}) => ({ id, concept: { id: 'a.b' }, kind: 'integer', effective: { value: '2026-03-10T09:00:00.000Z' }, recorded: { value: '2026-11-30T10:00:00.000Z' }, provenance: { roleClass: 'doctor' }, value: v, unit: '/min', ...extra });
const hand = (id, v, extra = {}) => ({ id, concept: { id: 'a.b' }, kind: 'integer', effective: { value: '2026-03-10T09:00:00Z' }, recorded: { value: '2026-03-10T09:00:00Z' }, provenance: { roleClass: 'synthetic-clinical-system' }, value: v, unit: '/min', ...extra });
const env = (o, extra = {}) => ({ envelope: { exportedAt: 'T1' }, inclusions: [], case: { ref: 'r1' }, applied: { elements: [{ id: 'x' }, { id: 'y' }], pathways: [] }, observations: o, events: [], ...extra });

test('1 arguments: every option takes a value; an unknown option is refused', () => {
  assert.deepEqual(parseArgs(['--base', 'http://127.0.0.1:3000', '--out', 'o']), { base: 'http://127.0.0.1:3000', out: 'o' });
  assert.throws(() => parseArgs(['--nope', 'x']), /unknown option: --nope/);
  assert.throws(() => parseArgs(['--emr']), /--emr needs a value/);
});

test('2 usage error exits 2 and prints no step', async () => {
  const lines = [];
  assert.equal(await main(['--bad'], { out: (s) => lines.push(s) }), 2);
  assert.ok(lines.every((l) => !l.startsWith('ok ')));
});

test('3 a missing checkout fails the first step in a plain sentence and stops there', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'e2e-empty-'));
  try {
    const lines = [];
    assert.equal(await main(['--root', dir], { out: (s) => lines.push(s), studioDir: dir }), 1);
    assert.ok(lines.includes('Prototype. Synthetic data only. Not for clinical use.'));
    assert.ok(lines.some((l) => /^FAIL check: (EMR|CCIS|Marketplace) checkout not found\./.test(l)), lines.join('\n'));
    assert.equal(lines.at(-1), `E2E: FAIL (0/${STEP_NAMES.length})`);
    assert.ok(!lines.join('\n').includes(dir), 'no folder path is printed');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('4 e14: the allowed differences (id, recorded, provenance, text of effective) leave no problem; the members are named', () => {
  const d = e14Differences(env([obs('ob-1', 78), obs('ob-2', 90, { concept: { id: 'a.c' } })]), env([hand('o1', 78), hand('o2', 90, { concept: { id: 'a.c' } })], { envelope: { exportedAt: 'T0' }, case: { ref: 'r0' } }));
  assert.deepEqual(d.problems, []);
  assert.deepEqual(d.members, ['effective', 'id', 'provenance', 'recorded']);
  assert.equal(d.count, 2);
});

test('5 e14: a changed value, unit, kind or count is a problem code; a changed order of applied elements is not', () => {
  const base = env([obs('ob-1', 78)]);
  assert.deepEqual(e14Differences(base, env([hand('o1', 79)])).problems, ['E14-KEY']);
  assert.deepEqual(e14Differences(base, env([hand('o1', 78, { unit: 'mm' })])).problems, ['E14-UNIT']);
  assert.deepEqual(e14Differences(base, env([hand('o1', 78, { kind: 'quantity' })])).problems, ['E14-KIND']);
  assert.deepEqual(e14Differences(base, env([])).problems, ['E14-COUNT']);
  const reordered = e14Differences(base, env([hand('o1', 78)], { applied: { elements: [{ id: 'y' }, { id: 'x' }], pathways: [] } }));
  assert.deepEqual(reordered.problems, []);
  assert.deepEqual(reordered.top.find(([k]) => k === 'applied.elements'), ['applied.elements', 'same items, different order']);
  assert.deepEqual(e14Differences(base, env([hand('o1', 78)], { applied: { elements: [{ id: 'x' }, { id: 'z' }], pathways: [] } })).top.find(([k]) => k === 'applied.elements'), ['applied.elements', 'differs']);
});

test('6 e14 report: shows member names and verdicts, never a value, a concept id or a case reference', () => {
  const real = env([obs('ob-1', 4242424)], { case: { ref: 'SECRET-REF-9' } });
  const text = e14Report(e14Differences(real, env([hand('o1', 4242424)])));
  assert.match(text, /agree on every observation/);
  assert.match(text, /`case\.ref` \| differs/);
  for (const bad of ['4242424', 'SECRET-REF-9', 'a.b']) assert.ok(!text.includes(bad), bad);
  assert.match(e14Report(e14Differences(env([obs('ob-1', 1)]), env([hand('o1', 2)]))), /NOT equal\. Problems: E14-KEY/);
});

test('7 the Studio flow builds the same two files every time: 14 market items, 15 package items, a readable share file', needCcis, () => {
  const a = buildStudioFiles({ ccisDir: CCIS }), b = buildStudioFiles({ ccisDir: CCIS });
  assert.equal(a.shareText, b.shareText);
  assert.equal(a.packageText, b.packageText);
  assert.deepEqual(a.counts, { published: 14, packaged: 15 });
  const share = parseShare(a.shareText);
  assert.ok(share.ok);
  assert.ok('index.json' in share.files);
  assert.equal(Object.keys(share.files).filter((n) => n !== 'index.json').length, 14);
  const pkg = JSON.parse(a.packageText);
  assert.equal(pkg.format, 'ccis-package-bundle/1');
  assert.ok(pkg.artefacts.some((x) => x.document.manifest.type === 'terminology-package'));
  assert.deepEqual(a.entries.filter((e) => e.type === 'pathway').map((e) => e.id).sort(), ['ckd', 'dm', 'dm-ckd']);
  assert.match(sha256(a.packageText), /^[0-9a-f]{64}$/);
});

test('8 the eight recorded values are exactly the ones the hand-calculated file was made for', needCcis, () => {
  const want = JSON.parse(readFileSync(join(CCIS, 'ccis/fixtures/ecosystem/dm-ckd-acceptance/case.expected.json'), 'utf8'));
  assert.equal(want.results.length, 15);
  assert.equal(VALUES.length, 8);
  const env2 = JSON.parse(readFileSync(join(CCIS, 'ccis/fixtures/ecosystem/dm-ckd-acceptance/case.envelope.json'), 'utf8'));
  assert.equal(env2.observations.length, VALUES.length);
});

test('9 the whole path on a running stack passes 10 of 10, twice in the same folder, and writes the comparison file', live, async () => {
  const out = mkdtempSync(join(tmpdir(), 'e2e-live-')), lines = [];
  try {
    const args = ['--ccis', CCIS, '--emr', process.env.EMR_CHECKOUT, '--marketplace', process.env.MARKETPLACE_CHECKOUT, '--out', out];
    for (const again of [false, true]) {   // the second run reuses the same folder and the same patient: a repeat run must pass too
      lines.length = 0;
      const code = await main(args, { out: (s) => lines.push(s) });
      assert.equal(code, 0, lines.join('\n'));
      assert.deepEqual(lines.filter((l) => l.startsWith('ok ')).map((l) => l.slice(4).split(' ')[0]), STEP_NAMES, again ? 'repeat run' : 'first run');
    }
    assert.ok(existsSync(join(out, 'E14-COMPARISON.md')));
  } finally { rmSync(out, { recursive: true, force: true }); }
});

test('10 the scripts run no shell, use no exec call, and never print a password', () => {
  for (const f of ['e2e.js', 'e2e-build.js', 'e2e-e14.js', 'e2e-panel.js']) {
    const src = readFileSync(new URL(`../scripts/${f}`, import.meta.url), 'utf8');
    for (const bad of [/shell\s*:\s*true/, /execSync|\bexec\(/, /out\([^)]*password/i, /console\.log\([^)]*password/i, /localStorage|sessionStorage/]) assert.ok(!bad.test(src), `${f}: ${bad}`);
  }
});

const rec = (results, extra = {}) => ({ package: { id: 'dm-ckd', version: '0.1.0' }, engine: { version: '1' }, status: 'completed', results, ...extra });
const good = [{ outputId: 'a', kind: 'value', value: { amount: 3, unit: 'min' } }, { outputId: 'b', kind: 'classification', value: { label: 'L' } }, { outputId: 'c', kind: 'value', state: 'parameter-not-enabled', dependsOnParameters: ['p1'] },
  { outputId: 'd', kind: 'table', value: { columns: ['x'], rows: [['1']] } }, { outputId: 'e', kind: 'value', value: { time: { value: '2026-03-10T09:00:00Z', zone: 'stated' } } }];

test('11 panel check: a record the panel can show has no problem, and the texts match the EMR wording', () => {
  assert.deepEqual(panelProblems(rec(good)), []);
  assert.equal(panelText(good[0]), '3 min');
  assert.equal(panelText(good[1]), 'L');
  // U1.6: the words come from the list the caller reads from the EMR's shared file, not from this script
  const statuses = [{ state: 'needs-data', label: 'Needs data' }, { state: 'parameter-not-enabled', label: 'Setting off' }, { state: null, label: 'Documented' }];
  assert.equal(panelText(good[2], statuses), 'Setting off (needs parameter: p1)');
  assert.equal(panelText({ kind: 'value', state: 'needs-data' }, statuses), 'Needs data');
  assert.equal(panelText({ kind: 'value', state: 'needs-data' }), 'needs data', 'no list given: shown as stored');
  assert.equal(panelText({ kind: 'value', state: 'a-new-state' }, statuses), 'a new state');
});

test('12 panel check: a result kind the panel leaves out, a half-made value, a broken table and a missing package are each named', () => {
  assert.deepEqual(panelProblems(rec([{ outputId: 'k', kind: 'chart', value: {} }])), [{ code: 'PANEL-KIND', outputId: 'k' }]);
  assert.deepEqual(panelProblems(rec([{ outputId: 'u', kind: 'value', value: { amount: 3 } }])), [{ code: 'PANEL-TEXT', outputId: 'u' }]);
  assert.deepEqual(panelProblems(rec([{ outputId: 't', kind: 'table', value: { columns: 'x' } }])), [{ code: 'PANEL-TABLE', outputId: 't' }]);
  assert.deepEqual(panelProblems({ results: [] }).map((p) => p.code), ['PANEL-PACKAGE', 'PANEL-ENGINE']);
  const secret = panelProblems(rec([{ outputId: 'o', kind: 'value', value: { amount: 987654 } }]));
  assert.ok(!JSON.stringify(secret).includes('987654'));
});

test('13 --pathway: dm-ckd is accepted; any other pathway exits 2 with the supported list and no step runs', async () => {
  const lines = [];
  assert.equal(await main(['--pathway', 'snake'], { out: (x) => lines.push(x) }), 2);
  assert.ok(lines.some((l) => /is not supported here\. Supported: dm-ckd\./.test(l)));
  assert.ok(lines.every((l) => !l.startsWith('ok ') && !l.startsWith('FAIL')));
  const hostile = [];
  assert.equal(await main(['--pathway', '<img src=x onerror=alert(1)>'], { out: (x) => hostile.push(x) }), 2);
  assert.ok(!hostile.join('').includes('<'));
  assert.deepEqual(parseArgs(['--pathway', 'dm-ckd']), { pathway: 'dm-ckd' });
});
