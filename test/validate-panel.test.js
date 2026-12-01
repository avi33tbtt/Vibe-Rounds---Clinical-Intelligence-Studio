// Row F12: validate panel model. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { element } from '../vendor/ccis/ccis-sdk-element.js';
import { compileArtefact } from '../vendor/ccis/ccis-compile.js';
import { validatePanel } from '../src/validate-panel.js';

const bind = (code) => ({ codeSystem: { id: 'local', version: '0.1.0' }, code, mapping: { status: 'mapped' } });
const fld = (key, code, owner, label) => ({ key, label: label ?? `Label ${key}`, type: 'string', cardinality: { min: 0, max: 1 }, epistemic: ['absent'], sourceClasses: ['imported'], ...(code ? { concept: bind(code) } : {}), ...(owner ? { ownedBy: owner } : {}) });
const el = (id, fields) => JSON.parse(JSON.stringify(element({
  manifest: { id, name: 'Demo', type: 'contextual-element', version: '0.1.0', publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft' },
  intent: { purpose: 'P.', setting: 'S.', population: 'Q.', exclusions: [], rationale: 'R.' },
  fields,
  provenance: { origin: 'O', basis: 'B' },
})));
const OWNER = { element: 'core.vitals', key: 'bpSys' };

test('1 a good draft passes all eight layers and compiles with the CCIS checksum', () => {
  const a = el('demo.one', [fld('a')]);
  const r = validatePanel(a);
  assert.equal(r.ok, true);
  assert.equal(r.outcome, 'passed');
  assert.equal(r.layers.length, 8);
  assert.ok(r.layers.every((l, i) => l.outcome === 'passed' && l.number === i + 1));
  const c = compileArtefact(a, { known: [] });
  assert.equal(r.compile.ok, true);
  assert.equal(r.compile.checksum, c.compiled.checksum);
  assert.equal(r.compile.bytes, c.compiled.canonical.length);
  assert.deepEqual(r.subject, { id: 'demo.one', type: 'contextual-element', version: '0.1.0' });
});

test('2 deterministic, frozen, input unchanged', () => {
  const a = el('demo.one', [fld('a')]);
  const before = JSON.stringify(a);
  const r1 = validatePanel(a);
  const r2 = validatePanel(a);
  assert.equal(JSON.stringify(r1), JSON.stringify(r2));
  assert.ok(Object.isFrozen(r1) && Object.isFrozen(r1.layers[0]) && Object.isFrozen(r1.compile));
  assert.equal(JSON.stringify(a), before);
});

test('3 a missing required member fails layer 2, later layers are not-run, compile names layer 2', () => {
  const a = el('demo.one', [fld('a')]);
  delete a.intent;
  const r = validatePanel(a);
  assert.equal(r.outcome, 'failed');
  assert.equal(r.layers[1].outcome, 'failed');
  assert.ok(r.layers.slice(2).every((l) => l.outcome === 'not-run' && l.reason));
  assert.equal(r.compile.ok, false);
  assert.match(r.compile.sentence, /layer 2 \(structural\)/);
  assert.ok(r.summary.errors >= 1);
});

test('4 diagnostics group by rule id, sorted, with counts and items', () => {
  const a = el('demo.one', [fld('a')]);
  delete a.intent;
  delete a.provenance;
  a.zzz = 1; // path order puts its rule after the two missing-member items, rule-id order puts it before
  const r = validatePanel(a);
  assert.ok(r.byRule.length >= 2);
  const ids = r.byRule.map((g) => g.ruleId);
  assert.deepEqual(ids, [...ids].sort());
  assert.equal(ids[0], 'CCIS-V2-002');
  const g = r.byRule.find((x) => x.ruleId === 'CCIS-V2-003');
  assert.ok(g && g.count === g.items.length && g.count >= 2);
  assert.ok(g.items.every((i) => typeof i.path === 'string' && i.message && i.hint));
});

test('5 known is honoured: an owner that does not resolve is skipped; a resolved owner with another concept fails; the right owner passes', () => {
  const owner = el('core.vitals', [fld('bpSys', 'systolic-pressure')]);
  const wrong = el('core.vitals', [fld('bpSys', 'other-concept')]);
  const user = el('htn.core', [fld('sbp', 'systolic-pressure', OWNER)]);
  assert.equal(validatePanel(user).outcome, 'passed');
  const bad = validatePanel(user, { known: [wrong] });
  assert.equal(bad.outcome, 'failed');
  assert.equal(bad.layers[4].outcome, 'failed');
  assert.ok(bad.byRule.some((g) => g.ruleId === 'CCIS-V5-014'));
  assert.match(bad.compile.sentence, /layer 5 \(graph-and-compatibility\)/);
  assert.equal(validatePanel(user, { known: [owner] }).outcome, 'passed');
});

test('6 a second owner is a warning that still compiles; strictOwnership fails it', () => {
  const owner = el('core.vitals', [fld('bpSys', 'systolic-pressure')]);
  const second = el('htn.core', [fld('sbp', 'systolic-pressure')]);
  const r = validatePanel(second, { known: [owner] });
  assert.equal(r.outcome, 'passed');
  assert.ok(r.summary.warnings >= 1);
  assert.equal(r.compile.ok, true);
  assert.ok(r.compile.warnings.length >= 1);
  const s = validatePanel(second, { known: [owner], strictOwnership: true });
  assert.equal(s.outcome, 'failed');
  assert.equal(s.compile.ok, false);
});

test('7 null, a string and an array give the fixed sentence and do not throw', () => {
  for (const bad of [null, 'text', [], undefined, 5]) {
    const r = validatePanel(bad);
    assert.equal(r.ok, false);
    assert.equal(r.sentence, 'There is no built question set to check. Build the question set first.');
  }
});

test('8 a hostile label never appears in the result', () => {
  const hostile = '<img src=x onerror=alert(1)>HOSTILE';
  const a = el('demo.one', [fld('a', null, null, hostile)]);
  delete a.intent;
  assert.ok(!JSON.stringify(validatePanel(a)).includes('HOSTILE'));
  const b = el('demo.two', [fld('a', 'unknown-concept', null, hostile)]);
  assert.ok(!JSON.stringify(validatePanel(b)).includes('HOSTILE'));
  assert.ok(!JSON.stringify(validatePanel(el('demo.three', [fld('a', null, null, hostile)]))).includes('HOSTILE'));
});
