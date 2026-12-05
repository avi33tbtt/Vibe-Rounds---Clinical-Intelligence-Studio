// Row F11a: the concept ownership report, warnings and view. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { element } from '../vendor/ccis/ccis-sdk-element.js';
import { emptyMarket, publishArtefact, indexText } from '../vendor/ccis/ccis-market.js';
import { loadCatalogue } from '../src/catalogue.js';
import { emptyWorkspace, putArtefact } from '../src/workspace.js';
import { elementsFrom, ownershipReport, secondOwnerWarnings, renderOwnershipReport, renderWarnings, EMPTY_REPORT } from '../src/concept-report.js';

const bind = (code) => ({ codeSystem: { id: 'local', version: '0.1.0' }, code, mapping: { status: 'mapped' } });
const fld = (key, code, owner) => ({ key, label: `Label ${key}`, type: 'string', cardinality: { min: 0, max: 1 }, epistemic: ['absent'], sourceClasses: ['imported'], ...(code ? { concept: bind(code) } : {}), ...(owner ? { ownedBy: owner } : {}) });
const el = (id, version, fields, status = 'draft') => {
  const a = JSON.parse(JSON.stringify(element({
    manifest: { id, name: 'Demo', type: 'contextual-element', version, publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft' },
    intent: { purpose: 'P.', setting: 'S.', population: 'Q.', exclusions: [], rationale: 'R.' },
    fields,
    provenance: { origin: 'O', basis: 'B' },
  })));
  a.manifest.status = status;
  return a;
};
const catalogueOf = (artefacts) => {
  let m = emptyMarket();
  for (const a of artefacts) { const r = publishArtefact({ market: m, artefact: a }); assert.ok(r.ok, JSON.stringify(r)); m = r.market; }
  const items = [{ path: 'market/index.json', text: indexText(m) }, ...Object.entries(m.files).map(([p, text]) => ({ path: `market/${p}`, text }))];
  const r = loadCatalogue(items);
  assert.ok(r.ok, JSON.stringify(r));
  return r.catalogue;
};
const OWNER = { element: 'core.vitals', key: 'bpSys' };
const owner = () => el('core.vitals', '0.1.0', [fld('bpSys', 'systolic-pressure')]);
const user = () => el('htn.core', '0.1.0', [fld('sbp', 'systolic-pressure', OWNER)]);

test('1 elementsFrom merges catalogue and workspace; the workspace wins at the same key; others are skipped', () => {
  const cat = catalogueOf([owner(), user()]);
  const changed = el('core.vitals', '0.1.0', [fld('bpSys2', 'systolic-pressure')]);
  const ws = putArtefact(emptyWorkspace(), changed).workspace;
  const list = elementsFrom({ catalogue: cat, workspace: ws });
  assert.equal(list.length, 2);
  assert.equal(list.find((a) => a.manifest.id === 'core.vitals').fields[0].key, 'bpSys2');
  assert.deepEqual(elementsFrom({}), []);
  assert.deepEqual(elementsFrom({ catalogue: null, workspace: null }), []);
});

test('2 one owner and one user give ok and no flags', () => {
  const r = ownershipReport([owner(), user()]);
  assert.deepEqual(r.summary, { concepts: 1, secondOwner: 0, needsOwner: 0 });
  assert.equal(r.rows[0].status, 'ok');
  assert.deepEqual(r.rows[0].owners, [OWNER]);
  assert.deepEqual(r.rows[0].users, [{ element: 'htn.core', key: 'sbp' }]);
});

test('3 two owner elements give second-owner with both listed', () => {
  const r = ownershipReport([owner(), el('htn.core', '0.1.0', [fld('sbp', 'systolic-pressure')])]);
  assert.deepEqual(r.rows[0].flags, ['second-owner', 'different-keys']);
  assert.deepEqual(r.rows[0].owners.map((o) => o.element), ['core.vitals', 'htn.core']);
  assert.equal(r.summary.secondOwner, 1);
});

test('4 users only give needs-owner', () => {
  const r = ownershipReport([user()]);
  assert.equal(r.rows[0].status, 'needs-owner');
  assert.ok(r.rows[0].flags.includes('needs-owner'));
  assert.equal(r.summary.needsOwner, 1);
});

test('5 different keys are information only; two owner fields in one element are not a second owner', () => {
  const r = ownershipReport([owner(), user()]);
  assert.deepEqual(r.rows[0].flags, ['different-keys']);
  const same = ownershipReport([el('core.vitals', '0.1.0', [fld('bpSys', 'systolic-pressure'), fld('bpSysB', 'systolic-pressure')])]);
  assert.equal(same.rows[0].status, 'ok');
  assert.ok(!same.rows[0].flags.includes('second-owner'));
});

test('6 secondOwnerWarnings: a second owner is named; a new version, a user field and a free concept are not', () => {
  const base = [owner()];
  const w = secondOwnerWarnings(base, el('htn.core', '0.1.0', [fld('sbp', 'systolic-pressure')]));
  assert.deepEqual(w, ['Clinical item systolic-pressure is already owned by core.vitals.bpSys. Make this field a user of it, or choose another clinical item.']);
  assert.deepEqual(secondOwnerWarnings(base, el('core.vitals', '0.2.0', [fld('bpSys', 'systolic-pressure')])), []);
  assert.deepEqual(secondOwnerWarnings(base, user()), []);
  assert.deepEqual(secondOwnerWarnings(base, el('htn.core', '0.1.0', [fld('pulse', 'pulse-rate')])), []);
  // Re-editing a saved draft at the same version: the candidate replaces its older copy and is still checked.
  const others = [owner(), el('htn.core', '0.1.0', [fld('creat', 'creatinine')])];
  const edited = el('core.vitals', '0.1.0', [fld('bpSys', 'systolic-pressure'), fld('creatB', 'creatinine')]);
  assert.deepEqual(secondOwnerWarnings(others, edited), ['Clinical item creatinine is already owned by htn.core.creat. Make this field a user of it, or choose another clinical item.']);
  assert.deepEqual(secondOwnerWarnings(base, { manifest: { type: 'pathway' } }), []);
});

test('7 the view draws text only; hostile ids stay text; empty report and warnings render', () => {
  const { document } = new JSDOM('<div id="r"></div>').window;
  const hostile = '<img src=x onerror=alert(1)>';
  const bad = { rows: [{ concept: hostile, owners: [{ element: hostile, key: hostile }], users: [], keys: [hostile], status: 'ok', flags: ['second-owner'] }], summary: { concepts: 1, secondOwner: 1, needsOwner: 0 } };
  const root = document.getElementById('r');
  root.append(renderOwnershipReport(document, bad), renderWarnings(document, [hostile]));
  assert.equal(document.querySelectorAll('img').length, 0);
  assert.ok(document.querySelector('td').textContent.includes('<img'));
  assert.equal(document.querySelectorAll('li').length, 1);
  assert.equal(renderOwnershipReport(document, ownershipReport([])).textContent, EMPTY_REPORT);
  assert.ok(root.textContent.includes('second owner'));
});

test('8 the report is deterministic, frozen, and leaves its input unchanged', () => {
  const input = [user(), owner()];
  const before = JSON.stringify(input);
  const a = JSON.stringify(ownershipReport(input));
  assert.equal(a, JSON.stringify(ownershipReport([owner(), user()])));
  assert.equal(JSON.stringify(input), before);
  assert.equal(Object.isFrozen(ownershipReport(input)), true);
});

test('c3 owner and user cells carry a defines / uses badge and each flag is a badge with its words (text still shown)', () => {
  const { document } = new JSDOM('<!doctype html><body></body>').window;
  const report = { rows: [{ concept: 'glucose', owners: [{ element: 'e.a', key: 'k' }], users: [{ element: 'e.b', key: 'm' }], keys: ['k', 'm'], flags: ['second-owner', 'different-keys'] }], summary: { concepts: 1, secondOwner: 1, needsOwner: 0 } };
  const root = renderOwnershipReport(document, report);
  const tds = [...root.querySelectorAll('tbody td')];
  assert.equal(tds[1].querySelector('.badge').textContent, 'defines');
  assert.equal(tds[2].querySelector('.badge').textContent, 'uses');
  assert.ok(tds[1].textContent.includes('e.a.k') && tds[2].textContent.includes('e.b.m'));
  assert.deepEqual([...tds[4].querySelectorAll('.badge')].map((b) => b.textContent), ['second owner', 'different keys']);
  assert.ok(tds[4].querySelector('.badge-warn') && tds[4].querySelector('.badge-info'));
});
