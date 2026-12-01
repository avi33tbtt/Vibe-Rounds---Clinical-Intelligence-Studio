// Task U2.4a: plain display names on the Studio first screen. Display only: artefact bytes do not change. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import jsdom from 'jsdom';
import { element } from '../vendor/ccis/ccis-sdk-element.js';
import { emptyWorkspace, putArtefact, saveWorkspace } from '../src/workspace.js';
import { buildPublishBundle } from '../src/publish-bundle.js';
import { shareFile } from '../src/publish-share.js';
import { audit, findTerms, extractVisible } from '../scripts/language-audit.js';
import { parseGlossary, lookup } from '../src/glossary.js';

const { JSDOM } = jsdom;
const ROOT = fileURLToPath(new URL('../', import.meta.url));
const json = (x) => JSON.parse(JSON.stringify(x));
const el = (id) => json(element({ manifest: { id, name: 'Demo', type: 'contextual-element', version: '0.1.0', publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft' }, intent: { purpose: 'P.', setting: 'S.', population: 'Q.', exclusions: [], rationale: 'R.' }, fields: [{ key: 'k', label: 'Label k', type: 'string', cardinality: { min: 0, max: 1 }, epistemic: ['absent'], sourceClasses: ['imported'] }], provenance: { origin: 'O', basis: 'B' } }));
const sha = (t) => createHash('sha256').update(t).digest('hex');
const glossary = parseGlossary(JSON.parse(readFileSync(new URL('../glossary.json', import.meta.url), 'utf8')));

test('1 the Studio first screen has no listed jargon word, in text or in the four attributes', async () => {
  const a = await audit({ studio: ROOT, ccis: null, emr: null });
  const first = a.found.filter((f) => f.via === 'first screen');
  assert.deepEqual(first.map((f) => `${f.where}: ${f.text}`), []);
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const dom = new JSDOM(html);
  assert.deepEqual(extractVisible(dom.window.document, dom.window, { includeHidden: true }).filter((x) => findTerms(x.text).length).map((x) => x.text), []);
});

test('1b the glossary files list the jargon words on purpose, so the audit does not read them as code', async () => {
  const a = await audit({ studio: ROOT, ccis: null, emr: null });
  assert.ok(a.found.every((f) => !/glossary/.test(f.where)), 'a glossary file was scanned');
});

test('2 the new labels use the plain names of the glossary', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  for (const term of ['element', 'workspace', 'rule pack', 'publish bundle', 'market', 'concept', 'concept ownership']) {
    const plain = lookup(glossary, term).plain;
    assert.ok(html.toLowerCase().includes(plain.toLowerCase()), `the page never shows "${plain}"`);
  }
  assert.match(html, /New question set/);
  assert.match(html, /Save to work file/);
  assert.match(html, /Build share package/);
});

test('3 artefact bytes do not change with the wording: a fixed workspace and share file keep their hashes', () => {
  const w = [el('demo.a'), el('demo.b')].reduce((acc, x) => putArtefact(acc, x).workspace, emptyWorkspace());
  assert.equal(sha(saveWorkspace(w)), 'fac4457e745e0eac78fff2058a667c566b9ead28cce5e6d1180467ae020ec22f');
  assert.equal(sha(shareFile(buildPublishBundle({ workspace: w })).text), 'b26bb8f102a25044957e05724cdbee4bfb3f1a21d807c192638284d440787e7d');
});

test('4 ids and file names keep their words: the formats still say workspace, bundle and market', () => {
  const w = emptyWorkspace();
  assert.match(saveWorkspace(w), /studio-workspace\/1/);
  assert.match(readFileSync(new URL('../src/publish-bundle.js', import.meta.url), 'utf8'), /studio-publish-bundle\/1/);
  assert.match(readFileSync(new URL('../src/publish-share.js', import.meta.url), 'utf8'), /studio-market-files\/1/);
});
