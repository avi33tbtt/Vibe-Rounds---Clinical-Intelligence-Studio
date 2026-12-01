// Row F22: analytics attach wired into the pathway composer. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { element } from '../vendor/ccis/ccis-sdk-element.js';
import { analytics } from '../vendor/ccis/ccis-sdk-analytics.js';
import { emptyWorkspace, putArtefact } from '../src/workspace.js';
import { newPathwayForm, setText, pickElement, pathwayFromForm } from '../src/pathway-form.js';
import { attachAnalytics, attachReport } from '../src/analytics-attach.js';
import { applyPathwayEdit } from '../src/pathway-state.js';
import { packagesFrom, STUDIO_RUNTIME } from '../src/analytics-sources.js';
import { mountPathwayComposer, partOf } from '../src/pathway-composer.js';
import { BLOCKED, STATIC_NOTE } from '../src/analytics-attach-view.js';

const J = (x) => JSON.parse(JSON.stringify(x));
const man = (id, type, status = 'draft') => ({ id, name: 'Demo', type, version: '0.1.0', publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status });
const EL = J(element({
  manifest: man('demo.a', 'contextual-element'),
  intent: { purpose: 'P.', setting: 'S.', population: 'Q.', exclusions: [], rationale: 'R.' },
  fields: [{ key: 'a', label: 'Label a', type: 'string', cardinality: { min: 0, max: 1 }, epistemic: ['absent'], sourceClasses: ['imported'] }],
  provenance: { origin: 'O', basis: 'B' },
}));
const PKG = J(analytics({
  manifest: man('demo.an', 'analytics-package'), question: 'Is a present?', intendedUsers: ['Demo.'], population: 'Demo.',
  limitations: { statement: 'Demo.', items: [] },
  context: [{ ref: { id: 'demo.a', type: 'contextual-element', range: '0.1.0' }, fields: ['a'] }],
  inputs: [{ key: 'a', element: 'demo.a', field: 'a', type: 'string', onMissing: 'indeterminate' }],
  parameters: [], operatorSet: { name: 'ccis-core-ops', version: '0.2.0' },
  computation: [{ output: 'o', expr: { op: 'is-present', args: [{ ref: 'input', id: 'a' }] } }],
  outputs: [{ id: 'o', kind: 'classification', labels: ['Present', 'Absent'], states: ['indeterminate'], carries: ['warnings', 'limitations', 'missingDataNotes'] }],
  interpretation: { meaning: 'Demo.', prohibited: ['Demo.'] }, executionProfile: { maxSteps: 100, maxDepth: 10, maxOutputBytes: 1000 },
  evidence: { statement: 'Demo.', sources: [] }, provenance: { origin: 'O', basis: 'B' },
}));
const TEXT = { id: 'demo.path', name: 'Demo path', version: '0.1.0', publisherName: 'Synthetic', scope: 'Scope.', intendedUse: 'Use.' };
const wsOf = (...arts) => arts.reduce((w, a) => putArtefact(w, a).workspace, emptyWorkspace());
const base = () => { let f = newPathwayForm(); for (const [n, v] of Object.entries(TEXT)) f = setText(f, n, v).form; return pickElement(f, EL).form; };

const mount = (initial) => {
  const holder = { ws: initial };
  const dom = new JSDOM('<!doctype html><body><div id="r"></div></body>');
  const { document } = dom.window;
  const said = [];
  mountPathwayComposer({ document, root: document.getElementById('r'), getCatalogue: () => null, getWorkspace: () => holder.ws, onSave: () => ({ sentence: 'saved' }), say: (s) => said.push(s) });
  const fire = (n, t = 'change') => n.dispatchEvent(new dom.window.Event(t, { bubbles: true }));
  const q = (s) => [...document.querySelectorAll(s)];
  const a = (s) => q(`[data-where="analytics"] ${s}`);
  const btn = (t) => q('button').find((b) => b.textContent === t);
  const start = () => {
    btn('New pathway').click();
    for (const [n, v] of Object.entries(TEXT)) { const i = q(`[data-where="text.${n}"]`)[0]; i.value = v; fire(i); }
    const s = q('select').find((x) => x.getAttribute('data-edit') === 'pick'); s.value = 'demo.a'; fire(s); btn('Add question set').click();
  };
  const attach = (id, req) => { const p = a('[data-edit="pick"]')[0]; p.value = id; fire(p); a('[data-edit="new-requirement"]')[0].value = req; btn('Attach').click(); };
  const text = () => a('p').map((p) => p.textContent);
  return { document, q, a, btn, start, attach, text, said, fire, holder };
};

test('1 packagesFrom reads catalogue-free workspace packages and ignores other types', () => {
  const found = packagesFrom({ workspace: wsOf(EL, PKG) });
  assert.deepEqual(found.map((x) => x.manifest.id), ['demo.an']);
  assert.deepEqual(packagesFrom(), []);
});

test('2 applyPathwayEdit attach, requirement, detach; an unknown package is refused P-011', () => {
  let r = applyPathwayEdit(base(), { kind: 'attach', id: 'demo.an', requirement: 'required' }, [EL], [PKG]);
  assert.equal(r.ok, true); assert.equal(r.redraw, true);
  r = applyPathwayEdit(r.form, { kind: 'requirement', id: 'demo.an', requirement: 'optional' }, [EL], [PKG]);
  assert.equal(r.form.analytics[0].requirement, 'optional');
  assert.deepEqual(applyPathwayEdit(r.form, { kind: 'detach', id: 'demo.an' }, [EL], [PKG]).form.analytics, []);
  const newer = J(PKG); newer.manifest.version = '0.10.0';
  const latest = applyPathwayEdit(base(), { kind: 'attach', id: 'demo.an', requirement: 'optional' }, [EL], [PKG, newer, J({ ...PKG, manifest: { ...PKG.manifest, version: '0.9.0' } })]);
  assert.equal(latest.form.analytics[0].ref.range, '0.10.0');
  const bad = applyPathwayEdit(base(), { kind: 'attach', id: 'demo.zz', requirement: 'optional' }, [EL], [PKG]);
  assert.equal(bad.ok, false); assert.equal(bad.code, 'P-011');
});

test('3 STUDIO_RUNTIME gives a compatible static report for a fitting pair', () => {
  const f = attachAnalytics(base(), PKG, 'required').form;
  const r = attachReport(f, [EL, PKG], STUDIO_RUNTIME);
  assert.equal(r.ok, true);
  assert.equal(r.packages[0].outcome, 'compatible');
  assert.equal(r.blocked, false);
});

test('4 mounted composer: Attach adds a row for the workspace package', () => {
  const m = mount(wsOf(EL, PKG));
  m.start();
  assert.deepEqual(m.a('[data-edit="pick"] option').map((o) => o.value), ['demo.an']);
  m.attach('demo.an', 'required');
  assert.ok(m.a('[data-where="analytics.0"]')[0].textContent.includes('demo.an 0.1.0'));
  assert.equal(m.a('[data-edit="requirement"]')[0].value, 'required');
});

test('5 Build after Attach shows the report; a required package no longer held shows BLOCKED', () => {
  const ok = mount(wsOf(EL, PKG)); ok.start(); ok.attach('demo.an', 'required'); ok.btn('Build pathway').click();
  assert.ok(ok.text().includes('Pathway: Compatible'));
  assert.ok(!ok.text().includes(BLOCKED));
  const lost = mount(wsOf(EL, PKG)); lost.start(); lost.attach('demo.an', 'required');
  lost.holder.ws = wsOf(EL); // the package is gone from the workspace before Build
  lost.btn('Build pathway').click();
  assert.ok(lost.text().includes(BLOCKED));
  assert.ok(lost.a('[data-where="analytics.0"]')[0].textContent.includes('Blocks the pathway.'));
  const optional = mount(wsOf(EL, PKG)); optional.start(); optional.attach('demo.an', 'optional');
  optional.holder.ws = wsOf(EL); optional.btn('Build pathway').click();
  assert.ok(!optional.text().includes(BLOCKED));
});

test('6 any edit clears the report, an analytics edit and a text edit alike', () => {
  const m = mount(wsOf(EL, PKG)); m.start(); m.attach('demo.an', 'optional'); m.btn('Build pathway').click();
  assert.ok(m.text().some((t) => t.startsWith('Pathway:')));
  const r = m.a('[data-edit="requirement"]')[0]; r.value = 'required'; m.fire(r);
  assert.ok(!m.text().some((t) => t.startsWith('Pathway:')));
  m.btn('Build pathway').click();
  assert.ok(m.text().some((t) => t.startsWith('Pathway:')));
  const t = m.q('[data-where="text.scope"]')[0]; t.value = 'Other.'; m.fire(t);
  assert.ok(!m.text().some((x) => x.startsWith('Pathway:')));
  m.btn('Build pathway').click();
  m.btn('New pathway').click();
  assert.ok(!m.text().some((x) => x.startsWith('Pathway:')));
});

test('7 a build error naming analytics is routed to the attach view', () => {
  const bad = { ...base(), analytics: [{ ref: { type: 'analytics-package', id: 'Bad_Id', range: '0.1.0' }, requirement: 'optional', kept: {} }] };
  const r = pathwayFromForm(bad);
  assert.equal(r.ok, false);
  assert.ok(r.errors.every((e) => /^analytics(\.|$)/.test(e.where)));
  assert.equal(partOf(r.errors[0]), 3);
  assert.equal(partOf({ where: 'contexts.0' }), 2);
  assert.equal(partOf({ where: 'text.id' }), 0);
});

test('8 the built page has the attach area, shows the static note after New, and no storage or network call', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const dom = new JSDOM(html, { runScripts: 'dangerously', beforeParse(w) { const boom = () => { throw new Error('forbidden'); }; w.fetch = boom; w.XMLHttpRequest = boom; for (const k of ['localStorage', 'sessionStorage', 'indexedDB']) Object.defineProperty(w, k, { get: boom, configurable: true }); } });
  const { document } = dom.window;
  assert.ok(document.querySelector('#composer [data-where="analytics"]'));
  [...document.querySelectorAll('#composer button')].find((b) => b.textContent === 'New pathway').click();
  const texts = [...document.querySelectorAll('#composer [data-where="analytics"] p')].map((p) => p.textContent);
  assert.ok(texts.includes('No analytics attached.'));
  assert.ok(texts.includes(STATIC_NOTE));
});
