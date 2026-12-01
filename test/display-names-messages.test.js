// Task U2.4b: plain display names in the sentences Studio shows after a first-screen action. Display only: codes, ids, keys and file formats keep their words.
// Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { rulePack } from '../vendor/ccis/ccis-sdk-rules.js';
import { audit, findTerms } from '../scripts/language-audit.js';
import { fileURLToPath } from 'node:url';
import { WORKSPACE_REFUSALS } from '../src/workspace.js';
import { EMPTY_SENTENCE } from '../src/workspace-file.js';
import { PATHWAY_FORM_REFUSALS } from '../src/pathway-form.js';
import { RULE_FORM_REFUSALS, formFromRulePack } from '../src/rule-form.js';
import { ELEMENT_FORM_REFUSALS } from '../src/element-form.js';
import { BUNDLE_SENTENCES } from '../src/publish-bundle.js';
import { PACKAGE_SENTENCES } from '../src/package-bundle.js';
import { TESTER_REFUSALS } from '../src/rule-tester.js';
import { EMPTY as CATALOGUE_EMPTY, NOTICE } from '../src/catalogue-view.js';
import { EMPTY_REPORT, KEYS_NOTE } from '../src/concept-report.js';
import { PICKER_SENTENCES } from '../src/concept-picker.js';
import { BUILD_FIRST as CHECK_BUILD_FIRST } from '../src/check-panel.js';
import { NO_FORM } from '../src/field-concepts.js';
import { MISMATCH, PROPOSE_NOTE } from '../src/pathway-contexts-view.js';
import * as ruleComposer from '../src/rule-composer.js';
import { SHARE_BUTTON, ALL_BUTTON, EMPTY_PUBLISH, publishFiles, renderPublishView } from '../src/publish-view.js';
import { buildPublishBundle } from '../src/publish-bundle.js';
import { emptyWorkspace, putArtefact } from '../src/workspace.js';
import { element } from '../vendor/ccis/ccis-sdk-element.js';
import { mountRuleBasics } from '../src/rule-form-view.js';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const values = (o) => (Array.isArray(o) ? o.map((r) => r.sentence ?? r) : Object.values(o));

test('1 the fixed sentences of every Studio screen name no listed jargon word', () => {
  const all = [
    ...values(WORKSPACE_REFUSALS), EMPTY_SENTENCE, ...values(PATHWAY_FORM_REFUSALS), ...values(RULE_FORM_REFUSALS), ...values(ELEMENT_FORM_REFUSALS),
    ...values(BUNDLE_SENTENCES), ...values(PACKAGE_SENTENCES), ...values(TESTER_REFUSALS), CATALOGUE_EMPTY, NOTICE, EMPTY_REPORT, KEYS_NOTE,
    ...values(PICKER_SENTENCES), CHECK_BUILD_FIRST, NO_FORM, MISMATCH, PROPOSE_NOTE, SHARE_BUTTON, ALL_BUTTON, EMPTY_PUBLISH,
    ruleComposer.BUILD_FIRST, ruleComposer.NOT_CHECKED, ruleComposer.START_FIRST, ruleComposer.BUILD_FAILED, ruleComposer.PICK_FIRST,
  ].filter((s) => typeof s === 'string');
  assert.ok(all.length > 50, `only ${all.length} sentences were read`);
  assert.deepEqual(all.filter((s) => findTerms(s).length), []);
});

test('2 the language audit finds no jargon in Studio code except the internal hash shim (never shown to a person)', async () => {
  const a = await audit({ studio: ROOT, ccis: null, emr: null });
  assert.deepEqual(a.found.map((f) => f.where), ['src/sha256.js:50']);
});

test('3 refusal codes keep their ids: only the sentences changed', () => {
  assert.deepEqual(WORKSPACE_REFUSALS.map((r) => r.code), ['W-001', 'W-002', 'W-003', 'W-004', 'W-005', 'W-006', 'W-007']);
  assert.ok(['P-004', 'P-006', 'P-010', 'P-011'].every((c) => PATHWAY_FORM_REFUSALS.some((r) => r.code === c)));
  assert.deepEqual(RULE_FORM_REFUSALS.slice(0, 2).map((r) => r.code), ['R-001', 'R-002']);
  assert.equal(ELEMENT_FORM_REFUSALS[0].code, 'E-001');
  assert.match(WORKSPACE_REFUSALS[3].sentence, /fingerprint/);
});

test('4 the publish table says "shared library" for a market file, while the file kind values stay market and emr', () => {
  const el = (id) => JSON.parse(JSON.stringify(element({ manifest: { id, name: 'Demo', type: 'contextual-element', version: '0.1.0', publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft' }, intent: { purpose: 'P.', setting: 'S.', population: 'Q.', exclusions: [], rationale: 'R.' }, fields: [{ key: 'k', label: 'Label k', type: 'string', cardinality: { min: 0, max: 1 }, epistemic: ['absent'], sourceClasses: ['imported'] }], provenance: { origin: 'O', basis: 'B' } })));
  const bundle = buildPublishBundle({ workspace: putArtefact(emptyWorkspace(), el('demo.a')).workspace });
  const files = publishFiles(bundle, { ok: true, text: '{}' });
  assert.deepEqual(files.map((f) => f.kind), ['market', 'market', 'emr']);
  const dom = new JSDOM('<!doctype html><body></body>');
  const node = renderPublishView(dom.window.document, { result: bundle, packageResult: { ok: true, text: '{}' } });
  const heads = [...node.querySelectorAll('th')].map((h) => h.textContent);
  assert.deepEqual(heads, ['File', 'Kind', 'Characters', 'Fingerprint', 'Download']);
  assert.deepEqual([...node.querySelectorAll('tbody tr')].map((r) => r.children[1].textContent), ['shared library', 'shared library', 'EMR']);
  assert.match(node.textContent, /Manifest fingerprint /);
});

test('5 the rule form labels the two free-text boxes "clinical item" and "question set", and still edits concept and element', () => {
  const dom = new JSDOM('<!doctype html><body><div id="r"></div></body>');
  const { document } = dom.window;
  const events = [];
  const spec = {
    manifest: { id: 'demo.rules', name: 'Demo rules', type: 'rule-pack', version: '0.1.0', publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft' },
    class: 'data-quality', scope: { pathways: [{ type: 'pathway', id: 'demo.path', range: '0.1.0' }] },
    inputs: [{ id: 'creat', concept: 'creatinine', element: 'demo.a', read: 'latest' }],
    parameters: [{ id: 'gapDays', label: 'Gap', kind: 'interval', units: ['d'], enabledByDefault: false, suppliedBy: 'Local' }],
    rules: [{ id: 'r1', kind: 'missing', severity: 'info', when: { op: 'not', args: [{ op: 'is-present', args: [{ ref: 'input', id: 'creat' }] }] }, message: { template: 'No value.' } }],
    tests: [{ id: 't1', rule: 'r1', fixture: 'f1', synthetic: true, enables: [], expect: 'fires' }], provenance: { origin: 'Synthetic origin', basis: 'Synthetic basis' }, sourceNote: 'Synthetic note.',
  };
  const view = mountRuleBasics({ document, root: document.getElementById('r'), onEdit: (e) => events.push(e) });
  view.setForm(formFromRulePack(rulePack(spec)).form, { available: [] });
  const labels = [...document.querySelectorAll('li[data-where^="inputs."] label')].map((l) => l.firstChild.textContent);
  assert.deepEqual(labels, ['id: ', 'clinical item: ', 'question set: ', 'read: ']);
  const box = document.querySelector('[data-edit="input"][data-name="concept"]');
  box.value = 'glucose';
  box.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  assert.deepEqual(events.at(-1), { kind: 'input', index: 0, name: 'concept', value: 'glucose' });
});
