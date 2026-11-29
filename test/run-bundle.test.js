// Row G2: the Studio's downloaded files, laid out as docs/PUBLISH-TO-MARKETPLACE.md says, run through the real CCIS command line.
// Prototype. Synthetic data only. Not for clinical use. Cases 6 and 7 need CCIS_CHECKOUT (a CCIS checkout); they skip without it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { unpackDownloads, mergeFolders, compareResults, main } from '../scripts/run-bundle.js';
import { emptyWorkspace, putArtefact, listArtefacts } from '../src/workspace.js';
import { newComposition, setCompositionText, setCompositionExclusions, setPathwayExclusions, pickPathway, chooseStages, chooseStandard, addExtraAnalytics, composeAll } from '../src/composition.js';
import { buildPublishBundle } from '../src/publish-bundle.js';
import { publishFiles, downloadName, PACKAGE_FILE_NAME } from '../src/publish-view.js';
import { loadMarket, indexText } from '../vendor/ccis/ccis-market.js';

const CCIS = process.env.CCIS_CHECKOUT;
const need = CCIS && existsSync(join(CCIS, 'ccis-cli.js')) ? {} : { skip: 'set CCIS_CHECKOUT to a CCIS checkout' };
const FX = new URL('./fixtures/ecosystem/', import.meta.url);
const rd = (n) => JSON.parse(readFileSync(new URL(n, FX), 'utf8'));
const ELEMENTS = ['core.presentation', 'core.examination', 'core.assessment-plan', 'core.vitals', 'core.fluid-balance', 'core.event-times', 'dm.core', 'dm.glycaemic-monitoring', 'ckd.core', 'ckd.kidney-function'];
const entry = (checksum) => ({ id: 'a', type: 'pathway', version: '1.0.0', path: 'artefacts/a/1.0.0.json', checksum });
const idx = (...es) => JSON.stringify({ entries: es });

// The F33c flow (author text of CCIS scripts/build-ecosystem-dm-ckd.js), then publish. dm-ckd names the dm and ckd pathways, so they go first (ED-196).
function downloads() {
  const DM = rd('dm.pathway.json');
  let w = emptyWorkspace();
  const put = (a) => { const r = putArtefact(w, a); assert.ok(r.ok, JSON.stringify(r)); w = r.workspace; };
  for (const a of [...ELEMENTS.map((i) => rd(`${i}.element.json`)), DM, rd('ckd.pathway.json')]) put(a);
  let c = newComposition();
  const text = { id: 'dm-ckd.group', name: 'Diabetes and kidney disease elements', version: '0.1.0', publisherName: 'Synthetic test publisher', purpose: 'Demo composition of two pathways.', setting: 'Any demo setting.', population: 'Synthetic people only.', rationale: 'Demonstration only.', origin: 'Synthetic demonstration.', basis: 'None. No clinical source.', pathwayId: 'dm-ckd', pathwayName: 'Diabetes and kidney disease documentation', pathwayVersion: '0.1.0', scope: 'Documentation of the information recorded for a person with diabetes and chronic kidney disease in the synthetic demo. Describes information needed only.', intendedUse: DM.intendedUse };
  for (const [n, v] of Object.entries(text)) c = setCompositionText(c, n, v).composition;
  c = setPathwayExclusions(setCompositionExclusions(c, ['No treatment choice.']).composition, DM.exclusions).composition;
  const avail = [{ key: 'dm@0.1.0' }, { key: 'ckd@0.1.0' }];
  for (const a of avail) c = pickPathway(c, a.key, avail).composition;
  c = addExtraAnalytics(chooseStandard(chooseStages(c, 'dm@0.1.0').composition, '0.2.0').composition, rd('dm-ckd.paired-renal-glycaemic-documentation.analytics.json'), 'optional', '^0.1.0').composition;
  const r = composeAll(c, { workspace: w });
  put(r.group.group); put(r.pathway.pathway);
  const base = JSON.parse(readFileSync(join(CCIS, 'market-ecosystem/index.json'), 'utf8')).entries.filter((e) => e.type === 'analytics-package');
  const files = Object.fromEntries(base.map((e) => [e.path, readFileSync(join(CCIS, 'market-ecosystem', e.path), 'utf8')]));
  const cat = (extra = []) => ({ market: loadMarket({ indexText: indexText({ index: { entries: [...base, ...extra.map((b) => b.entries).flat()] } }), files: { ...files, ...Object.assign({}, ...extra.map((b) => b.files)) } }).market });
  const keys = listArtefacts(w).map((x) => x.key);
  const one = buildPublishBundle({ workspace: w, catalogue: cat(), keys: keys.filter((k) => k !== 'dm-ckd@0.1.0') });
  const two = buildPublishBundle({ workspace: w, catalogue: cat([one]), keys: ['dm-ckd@0.1.0'] });
  assert.ok(one.ok && two.ok, JSON.stringify([one.results, two.results]));
  const out = { 'index.json': indexText({ index: { entries: [...one.entries, ...two.entries] } }), [PACKAGE_FILE_NAME]: '{}' };
  for (const b of [one, two]) for (const f of publishFiles(b).filter((x) => x.kind === 'market' && x.path !== 'index.json')) out[downloadName(f)] = f.text;
  return out;
}
const withFolder = (files, fn) => {
  const dir = mkdtempSync(join(tmpdir(), 'studio-g2-test-'));
  try { for (const [n, t] of Object.entries(files)) writeFileSync(join(dir, n), t); const lines = []; const code = fn(dir, (l) => lines.push(l)); return { code, lines, dir }; } finally { rmSync(dir, { recursive: true, force: true }); }
};
const run = (files) => withFolder(files, (dir, log) => main(['--ccis', CCIS, '--downloads', dir, '--base', join(CCIS, 'market-ecosystem')], log));

test('1 download names unpack to artefacts/<id>/<version>.json; index.json kept; the package bundle skipped', () => {
  const got = unpackDownloads({ 'index.json': 'I', 'artefacts__dm.core__0.1.0.json': 'A', 'artefacts__dm-ckd.group__0.1.0.json': 'B', [PACKAGE_FILE_NAME]: 'P' });
  assert.deepEqual(got, { 'index.json': 'I', 'artefacts/dm.core/0.1.0.json': 'A', 'artefacts/dm-ckd.group/0.1.0.json': 'B' });
});

test('2 an unknown name and a badly shaped name are refused, naming the file only', () => {
  for (const name of ['notes.txt', 'artefacts__Bad__1.0.0.json', 'artefacts__a__b__1.0.0.json', 'artefacts__a.json']) {
    assert.throws(() => unpackDownloads({ [name]: 'SECRET' }), (e) => e.message === `G2-NAME ${name}`);
  }
});

test('3 an identical overlap merges; a changed byte is G2-DIFF with the path only', () => {
  const a = { 'artefacts/a/1.0.0.json': 'one', 'index.json': idx(entry('sha256:1')) };
  assert.deepEqual(JSON.parse(mergeFolders(a, { ...a })['index.json']).entries.length, 1);
  assert.equal(mergeFolders(a, { 'artefacts/b/1.0.0.json': 'two' })['artefacts/b/1.0.0.json'], 'two');
  assert.throws(() => mergeFolders(a, { 'artefacts/a/1.0.0.json': 'ONE' }), (e) => e.message === 'G2-DIFF artefacts/a/1.0.0.json');
  assert.throws(() => mergeFolders(a, { 'index.json': idx(entry('sha256:2')) }), (e) => e.message === 'G2-DIFF artefacts/a/1.0.0.json' && !/sha256/.test(e.message));
});

const WANT = { results: [{ analytic: 'x', outputId: 'a', value: 3 }, { outputId: 'b', label: 'L' }, { outputId: 'c', state: 's' }] };
const REC = () => ({ status: 'completed', results: [{ 'x-analytic': 'x', outputId: 'a', value: { amount: 3 } }, { outputId: 'b', value: { label: 'L' } }, { outputId: 'c', state: 's' }] });

test('4 compareResults passes the expected rows, names a wrong outputId, counts a missing output', () => {
  assert.deepEqual(compareResults(REC(), WANT), []);
  const wrong = REC(); wrong.results[0].value.amount = 4;
  assert.deepEqual(compareResults(wrong, WANT), ['a']);
  const gone = REC(); gone.results.pop();
  assert.deepEqual(compareResults(gone, WANT), ['c']);
});

test('5 a record that is not completed fails', () => {
  assert.throws(() => compareResults({ ...REC(), status: 'failed' }, WANT), /G2-RECORD/);
  assert.throws(() => compareResults(null, WANT), /G2-RECORD/);
});

test('6 the Studio flow output runs through the CCIS command line and matches the hand-calculated record', need, () => {
  const r = run(downloads());
  assert.equal(r.code, 0, r.lines.join('\n'));
  assert.deepEqual(r.lines.filter((l) => l.startsWith('ok')).map((l) => l.slice(4)), ['unpack', 'merge', 'import', 'compat', 'run', 'show', 'compare']);
  assert.ok(r.lines.at(-1).startsWith('RUN-BUNDLE: PASS (7/7)'));
  assert.ok(!r.lines.join('\n').includes(tmpdir()) && !r.lines.join('\n').includes(r.dir));
});

test('7 one changed byte of a downloaded artefact stops before run; the byte is not printed', need, () => {
  const files = downloads();
  files['artefacts__dm-ckd.group__0.1.0.json'] = files['artefacts__dm-ckd.group__0.1.0.json'].replace('Demonstration only', 'Demonstratiox only');
  const r = run(files);
  assert.equal(r.code, 1);
  assert.ok(r.lines.includes('FAIL merge: G2-DIFF artefacts/dm-ckd.group/0.1.0.json'), r.lines.join('\n'));
  assert.ok(!r.lines.some((l) => l.startsWith('ok  run') || l.includes('Demonstratiox')));
});

test('8 the script has no network, clock, randomness or .pathname; a missing folder prints no path', () => {
  const src = readFileSync(new URL('../scripts/run-bundle.js', import.meta.url), 'utf8');
  for (const bad of [/fetch\(/, /node:(http|https|net|dns)/, /Date\.now|new Date|performance\./, /Math\.random|randomUUID/, /\.pathname/, /shell\s*:\s*true|execSync|import \{[^}]*\bexec\b/]) assert.ok(!bad.test(src), String(bad));
  const lines = []; const gone = join(tmpdir(), 'studio-g2-no-such-folder');
  assert.equal(main(['--ccis', tmpdir(), '--downloads', gone], (l) => lines.push(l)), 1);
  assert.ok(!lines.join('\n').includes(gone) && !lines.join('\n').includes(tmpdir()), lines.join('\n'));
});
