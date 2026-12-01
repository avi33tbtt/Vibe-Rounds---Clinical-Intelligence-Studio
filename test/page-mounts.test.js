// Row F29b: the page mounts moved out of the page entry. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { element } from '../vendor/ccis/ccis-sdk-element.js';
import { rulePack } from '../vendor/ccis/ccis-sdk-rules.js';
import { emptyMarket, publishArtefact, indexText } from '../vendor/ccis/ccis-market.js';
import { loadCatalogue } from '../src/catalogue.js';
import { emptyWorkspace, putArtefact, listArtefacts } from '../src/workspace.js';
import { newPathwayForm, setText, pickElement, pathwayFromForm } from '../src/pathway-form.js';
import { mountPageSections } from '../src/page-mounts.js';

const json = (x) => JSON.parse(JSON.stringify(x));
const A = json(element({
  manifest: { id: 'demo.a', name: 'Demo', type: 'contextual-element', version: '0.1.0', publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft' },
  intent: { purpose: 'P.', setting: 'S.', population: 'Q.', exclusions: [], rationale: 'R.' },
  fields: [{ key: 'k', label: 'Label k', type: 'string', cardinality: { min: 0, max: 1 }, epistemic: ['absent'], sourceClasses: ['imported'] }],
  provenance: { origin: 'O', basis: 'B' },
}));
const P = (() => { let f = newPathwayForm(); for (const [n, v] of Object.entries({ id: 'demo.path', name: 'demo.path', version: '0.1.0', publisherName: 'Synthetic', scope: 'Scope.', intendedUse: 'Use.' })) f = setText(f, n, v).form; f = pickElement(f, A).form; const r = pathwayFromForm(f); assert.ok(r.ok); return json(r.artefact); })();
const ref = (id) => ({ ref: 'input', id });
const R = json(rulePack({
  manifest: { id: 'demo.rules', name: 'Rules', type: 'rule-pack', version: '0.1.0', publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft' },
  class: 'data-quality', scope: { pathways: [{ type: 'pathway', id: 'demo.path', range: '0.1.0' }] },
  inputs: [{ id: 'a', concept: 'demo.a', read: 'latest' }], parameters: [],
  rules: [{ id: 'rMissing', kind: 'missing', severity: 'info', when: { op: 'not', args: [{ op: 'is-present', args: [ref('a')] }] }, message: { template: 'No value.' } }],
  tests: ['fires', 'does-not-fire', 'not-evaluated'].map((expect, i) => ({ id: `c${i}`, rule: 'rMissing', fixture: `f${i}`, synthetic: true, enables: [], expect })),
  provenance: { origin: 'Synthetic origin', basis: 'Synthetic basis' }, sourceNote: 'Synthetic note.',
}));
const catalogueOf = (list) => {
  let m = emptyMarket();
  for (const a of list) { const r = publishArtefact({ market: m, artefact: a }); assert.ok(r.ok, JSON.stringify(r)); m = r.market; }
  const r = loadCatalogue([{ path: 'market/index.json', text: indexText(m) }, ...Object.entries(m.files).map(([p, text]) => ({ path: `market/${p}`, text }))]);
  assert.ok(r.ok);
  return r.catalogue;
};

const setup = ({ ids = ['composer', 'composition', 'rules'], catalogue = null } = {}) => {
  const dom = new JSDOM(`<!doctype html><body>${ids.map((i) => `<section id="${i}"></section>`).join('')}</body>`);
  const { document } = dom.window;
  const st = { workspace: emptyWorkspace(), catalogue, set: [] }, said = [];
  const s = mountPageSections({ document, getCatalogue: () => st.catalogue, getWorkspace: () => st.workspace, setWorkspace: (w) => { st.set.push(w); st.workspace = w; }, say: (m) => said.push(m) });
  const btns = (id) => [...document.querySelectorAll(`#${id} button`)].map((b) => b.textContent);
  return { document, st, s, said, btns };
};

test('1 with all three places present the three sections are drawn', () => {
  const t = setup();
  assert.ok(t.btns('composer').includes('New pathway'));
  assert.ok(t.btns('composition').includes('New composition'));
  assert.ok(t.btns('rules').includes('New record checks'));
});

test('2 a missing place is skipped without an error', () => {
  const t = setup({ ids: ['rules'] });
  assert.deepEqual([t.btns('composer').length, t.btns('rules').includes('New record checks')], [0, true]);
  assert.doesNotThrow(() => t.s.refill());
});

test('3 save keeps the new workspace through setWorkspace and says the count', () => {
  const t = setup();
  const r = t.s.save(A);
  assert.equal(r.ok, true);
  assert.equal(r.sentence, 'Saved demo.a@0.1.0 to the workspace (1 artefacts). Nothing has been published.');
  assert.equal(t.st.set.length, 1);
  assert.equal(listArtefacts(t.st.workspace).length, 1);
});

test('4 a refused artefact returns the sentence and does not touch the workspace', () => {
  const t = setup();
  const r = t.s.save({ nothing: true });
  assert.equal(r.ok, false);
  assert.equal(typeof r.sentence, 'string');
  assert.equal(t.st.set.length, 0);
});

test('5 refill reaches the mounts: the composer Open list follows the catalogue', () => {
  const t = setup();
  const options = () => [...t.document.querySelectorAll('#composer select option')].map((o) => o.value);
  assert.deepEqual(options(), []);
  t.st.catalogue = catalogueOf([A, P]);
  t.s.refill();
  assert.deepEqual(options(), ['demo.path@0.1.0']);
});

test('5b refill reaches the rule builder too: its Open list follows the catalogue', () => {
  const t = setup();
  const options = () => [...t.document.querySelectorAll('#rules select option')].map((o) => o.value);
  assert.equal(options().includes('demo.rules@0.1.0'), false);
  t.st.catalogue = catalogueOf([A, P, R]);
  t.s.refill();
  assert.equal(options().includes('demo.rules@0.1.0'), true);
});

test('6 a second save sees the first: one shared workspace', () => {
  const t = setup();
  t.s.save(A);
  const r = t.s.save(P);
  assert.equal(r.ok, true);
  assert.match(r.sentence, /\(2 artefacts\)/);
});
