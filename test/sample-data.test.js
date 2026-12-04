// Task U4.2a: the built-in sample data. Synthetic data only. Not for clinical use.
// Cases 1 to 6 need nothing. Case 7 needs CCIS_CHECKOUT (a CCIS checkout; it skips without it).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { SAMPLE_DATA } from '../src/sample-data.js';
import { libraryItems, workspaceText, sampleInfo, SAMPLE_LABEL, SAMPLE_FOLDER } from '../src/sample.js';
import { loadCatalogue } from '../src/catalogue.js';
import { workspaceFromFileText } from '../src/workspace-file.js';
import { listArtefacts } from '../src/workspace.js';
import { buildPublishBundle } from '../src/publish-bundle.js';
import { buildSampleData, moduleText, fixtureNames, main } from '../scripts/build-sample.js';

const CCIS = process.env.CCIS_CHECKOUT;
const needCcis = CCIS && existsSync(join(CCIS, 'market-ecosystem')) ? {} : { skip: 'set CCIS_CHECKOUT to a CCIS checkout' };
const sha = (t) => createHash('sha256').update(t).digest('hex');

test('1 the sample library loads through the existing catalogue loader', () => {
  const r = loadCatalogue(libraryItems());
  assert.equal(r.ok, true);
  assert.ok(r.catalogue.rows.length >= 6);
  assert.ok(r.catalogue.rows.every((row) => row.type === 'analytics-package'));
  assert.ok(libraryItems().every((i) => i.path.startsWith(`${SAMPLE_FOLDER}/`)));
});

test('2 the sample work file loads through the existing work file loader', () => {
  const r = workspaceFromFileText(workspaceText());
  assert.equal(r.ok, true);
  const rows = listArtefacts(r.workspace);
  assert.equal(rows.length, 12);
  assert.equal(rows.filter((x) => x.type === 'contextual-element').length, 10);
  assert.equal(rows.filter((x) => x.type === 'pathway').length, 2);
  assert.ok(!rows.some((x) => x.key.startsWith('dm-ckd@')), 'the composed pathway is left for the tour to build');
});

test('3 the two pieces work together: the work file publishes against the sample library', () => {
  const ws = workspaceFromFileText(workspaceText()).workspace;
  const cat = loadCatalogue(libraryItems()).catalogue;
  const b = buildPublishBundle({ workspace: ws, catalogue: cat });
  assert.equal(b.ok, true, JSON.stringify(b.results.filter((x) => x.outcome === 'refused')));
  assert.ok(b.results.every((x) => x.outcome === 'published'), 'nothing is "unchanged": the work file is not already in the library');
});

test('4 the data is labelled synthetic and holds no network or storage address', () => {
  assert.equal(SAMPLE_LABEL, 'Sample data, synthetic');
  assert.deepEqual(sampleInfo(), { label: 'Sample data, synthetic', workFileItems: 12, libraryFiles: 6 });
  assert.match(workspaceText(), /Synthetic data only\. Not for clinical use\./);
  const all = moduleText(SAMPLE_DATA) + readFileSync(new URL('../src/sample.js', import.meta.url), 'utf8');
  assert.doesNotMatch(all, /https?:\/\/|localStorage|sessionStorage|indexedDB|fetch\(|Date\.now|Math\.random/);
});

test('5 a tampered sample is refused by the loaders, not shown (checksums guard it)', () => {
  const items = libraryItems().map((i, n) => (n === 1 ? { ...i, text: `${i.text} ` } : i));
  assert.equal(loadCatalogue(items).ok, false);
  const bad = JSON.parse(workspaceText());
  bad.artefacts[0].checksum = 'sha256:00';
  assert.equal(workspaceFromFileText(JSON.stringify(bad)).ok, false);
});

test('6 staleness, no checkout needed: every Studio fixture still has the hash recorded at build time', () => {
  const fixtures = SAMPLE_DATA.sources.filter((s) => s.kind === 'studio-fixture');
  assert.deepEqual(fixtures.map((s) => s.path.replace('test/fixtures/ecosystem/', '')), fixtureNames());
  for (const s of fixtures) assert.equal(sha(readFileSync(new URL(`../${s.path}`, import.meta.url), 'utf8')), s.sha256, `${s.path} changed: rebuild with scripts/build-sample.js`);
  for (const s of SAMPLE_DATA.sources.filter((x) => x.kind === 'ccis-market-ecosystem')) assert.equal(sha(SAMPLE_DATA.library.files[s.path]), s.sha256);
});

test('7 staleness against CCIS: a rebuild gives the same file byte for byte, and --check passes', needCcis, () => {
  assert.equal(moduleText(buildSampleData({ ccisDir: CCIS })), readFileSync(new URL('../src/sample-data.js', import.meta.url), 'utf8'));
  assert.equal(main(['--ccis', CCIS, '--check']), 0);
});

test('8 the script refuses without a CCIS checkout', () => {
  const quiet = console.error; console.error = () => {};
  try { assert.equal(main([], {}), 2); assert.equal(main(['--ccis', '/nonexistent-folder'], {}), 2); } finally { console.error = quiet; }
});
