// Row F13: validate panel view. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { element } from '../vendor/ccis/ccis-sdk-element.js';
import { validatePanel } from '../src/validate-panel.js';
import { renderValidatePanel, mountValidatePanel, EMPTY_PANEL } from '../src/validate-panel-view.js';

const bind = (code) => ({ codeSystem: { id: 'local', version: '0.1.0' }, code, mapping: { status: 'mapped' } });
const fld = (key, code) => ({ key, label: `Label ${key}`, type: 'string', cardinality: { min: 0, max: 1 }, epistemic: ['absent'], sourceClasses: ['imported'], ...(code ? { concept: bind(code) } : {}) });
const el = (id, fields) => JSON.parse(JSON.stringify(element({
  manifest: { id, name: 'Demo', type: 'contextual-element', version: '0.1.0', publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft' },
  intent: { purpose: 'P.', setting: 'S.', population: 'Q.', exclusions: [], rationale: 'R.' },
  fields,
  provenance: { origin: 'O', basis: 'B' },
})));
const doc = () => new JSDOM('<div id="r"></div>').window.document;
const rows = (node) => [...node.querySelectorAll('tbody tr')];

test('1 a good draft: passed, eight layer rows, the checksum equals the model', () => {
  const d = doc();
  const r = validatePanel(el('demo.one', [fld('a')]));
  const node = renderValidatePanel(d, r);
  assert.equal(rows(node).length, 8);
  assert.match(node.textContent, /Checked demo\.one@0\.1\.0: passed\. 0 errors, 0 warnings\./);
  assert.ok(node.textContent.includes(`Fingerprint ${r.compile.checksum}, ${r.compile.bytes} bytes.`));
});

test('2 a broken element: failed, later layers say not run with reasons, compile sentence shown', () => {
  const d = doc();
  const a = el('demo.one', [fld('a')]);
  delete a.intent;
  const r = validatePanel(a);
  const node = renderValidatePanel(d, r);
  const cells = rows(node).map((tr) => [...tr.children].map((c) => c.textContent));
  assert.equal(cells[1][2], 'failed');
  assert.ok(cells.slice(2).every((c) => c[2] === 'not run' && c[5].length > 0));
  assert.ok(node.textContent.includes(r.compile.sentence));
});

test('3 diagnostics: one heading per rule group with its count and one item per item', () => {
  const d = doc();
  const a = el('demo.one', [fld('a')]);
  delete a.intent;
  delete a.provenance;
  a.zzz = 1; // a second rule group
  const r = validatePanel(a);
  assert.ok(r.byRule.length >= 2);
  const node = renderValidatePanel(d, r);
  const heads = [...node.querySelectorAll('strong')].map((x) => x.textContent);
  for (const g of r.byRule) assert.ok(heads.includes(g.severity === 'error' ? `Must fix (${g.count})` : `Worth a look (${g.count})`));
  const inDetails = [...node.querySelectorAll('details')].map((x) => x.textContent).join(' ');
  const firstLevel = [...node.querySelectorAll(':scope > div > p, :scope > strong, :scope > p')].map((x) => x.textContent).join(' ');
  for (const g of r.byRule) {
    assert.ok(inDetails.includes(`Code: ${g.ruleId}`), g.ruleId);
    assert.ok(!firstLevel.includes(g.ruleId), `${g.ruleId} must not be first-level text`);
    for (const i of g.items) assert.ok(inDetails.includes(`${i.path}: ${i.message}`));
  }
  assert.equal(node.querySelectorAll('details').length, r.byRule.length);
});

test('4 a passed result with a second-owner warning lists the warning', () => {
  const d = doc();
  const owner = el('core.vitals', [fld('bpSys', 'systolic-pressure')]);
  const second = el('htn.core', [fld('sbp', 'systolic-pressure')]);
  const r = validatePanel(second, { known: [owner] });
  assert.equal(r.outcome, 'passed');
  const node = renderValidatePanel(d, r);
  assert.match(node.textContent, /Compiled\./);
  for (const w of r.compile.warnings) { assert.ok(node.textContent.includes(`Code: ${w.ruleId}`)); assert.ok(node.textContent.includes(`Place: ${w.path}`)); }
  assert.ok(r.compile.warnings.length >= 1);
});

test('5 { ok: false, sentence } shows only the sentence', () => {
  const d = doc();
  const r = validatePanel(null);
  const node = renderValidatePanel(d, r);
  assert.equal(node.children.length, 1);
  assert.equal(node.textContent, r.sentence);
});

test('6 hostile strings are text only: no extra elements', () => {
  const d = doc();
  const h = '<img src=x onerror=alert(1)><script>1</script>';
  const result = {
    ok: true, subject: { id: h, type: 't', version: h }, outcome: h,
    layers: [{ number: 1, name: h, outcome: 'failed', reason: h, errors: 1, warnings: 0 }],
    byRule: [{ ruleId: h, severity: h, count: 1, items: [{ path: h, message: h, hint: h }] }],
    summary: { errors: 1, warnings: 0 },
    compile: { ok: true, checksum: h, bytes: 1, warnings: [{ ruleId: h, path: h }] },
    note: h,
  };
  const node = renderValidatePanel(d, result);
  assert.equal(node.querySelectorAll('img, script').length, 0);
  assert.ok(node.textContent.includes(h));
  const tags = new Set([...node.querySelectorAll('*')].map((n) => n.tagName));
  assert.deepEqual([...tags].sort(), ['DETAILS', 'DIV', 'P', 'STRONG', 'SUMMARY', 'TABLE', 'TBODY', 'TD', 'TH', 'THEAD', 'TR']);
});

test('7 show twice replaces the content, clear gives the empty text', () => {
  const d = doc();
  const root = d.getElementById('r');
  const view = mountValidatePanel({ document: d, root });
  assert.equal(root.textContent, EMPTY_PANEL);
  assert.equal(root.getAttribute('aria-live'), 'polite');
  view.show(validatePanel(el('demo.one', [fld('a')])));
  view.show(validatePanel(el('demo.two', [fld('a')])));
  assert.ok(root.textContent.includes('demo.two') && !root.textContent.includes('demo.one'));
  view.clear();
  assert.equal(root.textContent, EMPTY_PANEL);
});

test('8 nothing interactive, and the note line is present', () => {
  const d = doc();
  const r = validatePanel(el('demo.one', [fld('a')]));
  const node = renderValidatePanel(d, r);
  assert.equal(node.querySelectorAll('button, a, input, select, textarea, [onclick]').length, 0);
  assert.ok(node.textContent.includes('These are software checks. They say nothing about clinical safety.'));
});

test('8 U2.5c: a compile failure with a code shows its plain text first and the code inside Details; without a code the sentence is shown', () => {
  const d = doc();
  const base = { ok: true, subject: { id: 'a', type: 't', version: '0.1.0' }, outcome: 'failed', layers: [], byRule: [], summary: { errors: 0, warnings: 0 }, note: 'n' };
  const coded = renderValidatePanel(d, { ...base, compile: { ok: false, sentence: 'Program wording here.', code: 'CCIS-C-002' } });
  assert.match(coded.textContent, /A name is used twice/);
  assert.equal(coded.querySelector('details').open, false);
  assert.match(coded.querySelector('details').textContent, /Code: CCIS-C-002/);
  const plain = renderValidatePanel(d, { ...base, compile: { ok: false, sentence: 'Nothing was compiled: layer 2 did not pass.' } });
  assert.ok(plain.textContent.includes('Nothing was compiled: layer 2 did not pass.'));
});
