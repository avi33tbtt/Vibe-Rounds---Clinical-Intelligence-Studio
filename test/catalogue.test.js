// Row F5: the catalogue model. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { element } from '../vendor/ccis/ccis-sdk-element.js';
import { emptyMarket, publishArtefact, indexText } from '../vendor/ccis/ccis-market.js';
import { loadCatalogue, listByType, artefactOf } from '../src/catalogue.js';

const mk = (id, version = '0.1.0', status = 'draft', purpose = 'Demonstration.') => {
  const a = JSON.parse(JSON.stringify(element({
    manifest: { id, name: 'Demo element', type: 'contextual-element', version, publisher: { name: 'Synthetic test publisher' }, standard: { version: '0.1.0' }, status: 'draft' },
    intent: { purpose, setting: 'Any.', population: 'Synthetic.', exclusions: [], rationale: 'Demonstration only.' },
    fields: [{ key: 'demoKey', label: 'Demo label', type: 'string', cardinality: { min: 0, max: 1 }, epistemic: ['absent'], sourceClasses: ['clinician-entered'] }],
    provenance: { origin: 'Demonstration', basis: 'None' },
  })));
  a.manifest.status = status; // the SDK builds drafts; the market accepts draft and deprecated plain copies
  return a;
};
const market = (artefacts) => {
  let m = emptyMarket();
  for (const a of artefacts) { const r = publishArtefact({ market: m, artefact: a }); assert.ok(r.ok, JSON.stringify(r)); m = r.market; }
  return m;
};
// What a browser gives for a picked folder: the first path segment is the folder name.
const picked = (m) => [{ path: 'market/index.json', text: indexText(m) }, ...Object.entries(m.files).map(([p, text]) => ({ path: `market/${p}`, text }))];
const SET = [mk('dm.core', '0.10.0'), mk('dm.core', '0.2.0', 'deprecated'), mk('ckd.core', '0.1.0')];
const load = (items) => { const r = loadCatalogue(items); assert.ok(r.ok, JSON.stringify(r)); return r.catalogue; };

test('1 a market loads from picked files and lists by type, id and semver (0.2.0 before 0.10.0)', () => {
  const groups = listByType(load(picked(market(SET))));
  assert.equal(groups.length, 1);
  assert.equal(groups[0].type, 'contextual-element');
  assert.deepEqual(groups[0].rows.map((r) => r.key), ['ckd.core@0.1.0', 'dm.core@0.2.0', 'dm.core@0.10.0']);
});

test('2 artefactOf equals the published artefact, is a fresh copy, and an unknown key is refused', () => {
  const cat = load(picked(market(SET)));
  const r = artefactOf(cat, 'ckd.core@0.1.0');
  assert.ok(r.ok);
  assert.deepEqual(r.artefact, SET[2]);
  r.artefact.manifest.id = 'changed';
  assert.equal(artefactOf(cat, 'ckd.core@0.1.0').artefact.manifest.id, 'ckd.core');
  assert.deepEqual(artefactOf(cat, 'nope@0.1.0'), { ok: false });
});

test('3 a changed byte in one artefact file refuses the whole market with the loader sentence', () => {
  const items = picked(market(SET));
  const i = items.findIndex((x) => x.path.endsWith('ckd.core/0.1.0.json'));
  items[i] = { ...items[i], text: items[i].text.replace('Demonstration.', 'Demonstratiom.') };
  const r = loadCatalogue(items);
  assert.equal(r.ok, false);
  assert.match(r.refusal.id, /^M-/);
  assert.ok(r.refusal.sentence.length > 0);
});

test('4 an extra file, a missing index and non-array input are refused without throwing', () => {
  const items = picked(market(SET));
  for (const bad of [[...items, { path: 'market/extra.txt', text: 'x' }], items.filter((x) => !x.path.endsWith('index.json')), null, 'x', [{ path: '../index.json', text: '{}' }], [{ path: 'a', text: 1 }]]) {
    const r = loadCatalogue(bad);
    assert.equal(r.ok, false);
    assert.equal(typeof r.refusal.sentence, 'string');
  }
});

test('5 a hostile id or status is only data in a row and never a key of anything', () => {
  const hostile = '{{CSP}} $& __proto__ constructor \u202e';  // the market gate itself refuses markup (CCIS-V6-002)
  const cat = load(picked(market([mk('dm.core', '0.1.0', 'draft', hostile)])));
  assert.ok(artefactOf(cat, 'dm.core@0.1.0').artefact.intent.purpose === hostile);
  assert.equal(({}).polluted, undefined);
  assert.equal(Object.keys(listByType(cat)[0].rows[0]).includes('__proto__'), false);
  const refused = loadCatalogue([{ path: 'm/index.json', text: '{"__proto__":1}' }]);
  assert.equal(refused.ok, false);
  assert.equal(typeof refused.refusal.sentence, 'string');
});

test('6 a draft and a deprecated entry are listed with their status, not hidden', () => {
  const rows = listByType(load(picked(market(SET))))[0].rows;
  assert.equal(rows.find((r) => r.key === 'dm.core@0.2.0').deprecated, true);
  assert.equal(rows.find((r) => r.key === 'dm.core@0.2.0').status, 'deprecated');
  assert.equal(rows.find((r) => r.key === 'ckd.core@0.1.0').status, 'draft');
  assert.equal(rows.length, 3);
});

test('7 rows hold index data only, no artefact body and no field text', () => {
  const rows = listByType(load(picked(market(SET))))[0].rows;
  for (const r of rows) {
    assert.deepEqual(Object.keys(r).sort(), ['checksumShort', 'deprecated', 'id', 'key', 'status', 'type', 'validationSummary', 'version', 'warningCount']);
    assert.doesNotMatch(JSON.stringify(r), /Demonstration|demoKey|fields|intent/);
  }
});

test('8 the module source has no clock, network, randomness or storage API', () => {
  const src = readFileSync(new URL('../src/catalogue.js', import.meta.url), 'utf8').replace(/^\s*\/\/.*$/gm, '');
  for (const bad of [/\bDate\b/, /Math\.random/, /\bfetch\b/, /node:/, /localStorage|sessionStorage|indexedDB/, /getRandomValues|randomUUID/, /\beval\b|new Function/, /\bdocument\b|\bwindow\b/]) assert.doesNotMatch(src, bad);
});
