// Row F19a: the composition mount in jsdom (not on the page). Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { element } from '../vendor/ccis/ccis-sdk-element.js';
import { emptyWorkspace, putArtefact } from '../src/workspace.js';
import { newPathwayForm, setText, pickElement, pathwayFromForm } from '../src/pathway-form.js';
import { COMPOSITION_REFUSALS } from '../src/composition.js';
import { mountComposition, START_FIRST, COMPOSE_FIRST, CANNOT_SAVE } from '../src/composition-mount.js';

const bind = (code) => ({ codeSystem: { id: 'local', version: '0.1.0' }, code, display: 'Glucose', mapping: { status: 'mapped' } });
const field = (key, extra = {}) => ({ key, label: `Label ${key}`, type: 'string', cardinality: { min: 0, max: 1 }, epistemic: ['absent'], sourceClasses: ['imported'], ...extra });
const el = (id, key, owner, extra) => JSON.parse(JSON.stringify(element({
  manifest: { id, name: 'Demo', type: 'contextual-element', version: '0.1.0', publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft' },
  intent: { purpose: 'P.', setting: 'S.', population: 'Q.', exclusions: [], rationale: 'R.' },
  fields: [field(key, { concept: bind('glucose'), ...(owner ? { ownedBy: owner } : {}) }), ...(extra ? [field(extra)] : [])],
  provenance: { origin: 'O', basis: 'B' },
})));
const pw = (id, els) => { let f = newPathwayForm(); for (const [n, v] of Object.entries({ id, name: id, version: '0.1.0', publisherName: 'Synthetic', scope: 'Scope.', intendedUse: 'Use.' })) f = setText(f, n, v).form; for (const e of els) f = pickElement(f, e).form; const r = pathwayFromForm(f); assert.ok(r.ok, JSON.stringify(r)); return JSON.parse(JSON.stringify(r.artefact)); };
const ws = (list) => list.reduce((w, a) => { const r = putArtefact(w, a); assert.ok(r.ok, JSON.stringify(r)); return r.workspace; }, emptyWorkspace());
const E1 = el('e.one', 'a'), E2 = el('e.two', 'b', { element: 'e.one', key: 'a' }, 'd'), E3 = el('e.three', 'c');
const READY = () => ws([E1, E2, pw('p.one', [E1]), pw('p.two', [E2])]);
const TWO = () => ws([E1, E3, pw('p.one', [E1]), pw('p.two', [E3])]);
const K = ['p.one@0.1.0', 'p.two@0.1.0'];
const GT = { id: 'demo.group', name: 'Demo group', version: '0.1.0', publisherName: 'Synthetic', purpose: 'P.', setting: 'S.', population: 'Q.', rationale: 'R.', origin: 'O', basis: 'B', pathwayId: 'demo.composed', pathwayName: 'Composed', pathwayVersion: '0.1.0', scope: 'Scope.', intendedUse: 'Use.' };

const setup = (workspace = READY()) => {
  const dom = new JSDOM('<!doctype html><body><div id="r"></div></body>');
  const { document } = dom.window;
  const said = [], saved = [];
  const m = mountComposition({ document, root: document.getElementById('r'), getCatalogue: () => null, getWorkspace: () => workspace, onSave: (a) => { saved.push(a); return { ok: true, sentence: `Saved ${a.manifest.type}.` }; }, say: (s) => said.push(s) });
  const q = (s) => [...document.querySelectorAll(s)];
  const btn = (t) => q('button').find((b) => b.textContent === t);
  const fire = (n) => n.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  const name = (n) => q(`[data-name="${n}"]`)[0];
  const set = (n, v) => { const c = name(n); c.value = v; fire(c); };
  const pick = (key) => { const s = q('select').find((x) => x.getAttribute('data-edit') === 'pick' && !x.hasAttribute('data-concept')); s.value = key; btn('Add pathway').click(); };
  const fill = () => { for (const [n, v] of Object.entries(GT)) set(n, v); };
  return { document, m, q, btn, fire, set, name, pick, fill, said, saved, text: () => document.body.textContent };
};
const ready = (t) => { t.btn('New composition').click(); t.fill(); K.forEach(t.pick); t.btn('Compose').click(); };

test('1 the mount draws the bar; New shows the inputs', () => {
  const t = setup();
  for (const b of ['New composition', 'Compose', 'Save to workspace']) assert.ok(t.btn(b), b);
  assert.equal(t.name('scope'), undefined);
  t.btn('New composition').click();
  assert.ok(t.name('scope'));
});

test('2 a text edit keeps the control node; pick redraws and lists the key', () => {
  const t = setup();
  t.btn('New composition').click();
  const node = t.name('name');
  t.set('name', 'Changed');
  assert.equal(t.name('name'), node);
  assert.equal(t.name('name').value, 'Changed');
  t.pick(K[0]);
  assert.notEqual(t.name('name'), node);
  assert.ok(t.q('li').some((li) => li.textContent.startsWith(K[0])));
});

test('3 a refused pick (unknown key) says the fixed sentence and keeps the composition', () => {
  const t = setup();
  t.btn('New composition').click();
  t.pick(K[0]);
  const s = t.q('select').find((x) => x.getAttribute('data-edit') === 'pick' && !x.hasAttribute('data-concept'));
  const o = t.document.createElement('option');
  o.value = 'nope@9.9.9';
  s.append(o);
  t.pick('nope@9.9.9');
  assert.equal(t.said.at(-1), 'That pathway is not available, or is already picked.');
  assert.ok(t.text().includes('That pathway is not available'));
  assert.equal(t.q('li').filter((li) => li.textContent.startsWith('p.')).length, 1);
});

test('4 Compose needs a start and two pathways; two good ones show the table and Ready', () => {
  const t = setup();
  t.btn('Compose').click();
  assert.equal(t.said.at(-1), START_FIRST);
  t.btn('New composition').click();
  t.fill();
  t.pick(K[0]);
  t.btn('Compose').click();
  assert.ok(t.said.at(-1).startsWith(COMPOSITION_REFUSALS[0].sentence));
  t.pick(K[1]);
  t.btn('Compose').click();
  assert.ok(t.text().includes('Group: Ready') && t.text().includes('Pathway: Built'));
  assert.equal(t.q('tbody tr').length, 1);
});

test('5 any accepted edit clears the results', () => {
  const t = setup();
  ready(t);
  assert.ok(t.text().includes('Group: Ready'));
  t.set('purpose', 'Changed.');
  assert.ok(!t.text().includes('Group: Ready'));
  t.btn('Save to workspace').click();
  assert.equal(t.said.at(-1), COMPOSE_FIRST);
  assert.equal(t.saved.length, 0);
  t.btn('Compose').click();
  assert.ok(t.text().includes('Group: Ready'));
  t.q('button').find((b) => b.textContent === 'Remove').click();
  assert.ok(!t.text().includes('Group: Ready'));
});

test('6 two owners: Compose is blocked; choose recomposes and shows the revision line', () => {
  const t = setup(TWO());
  ready(t);
  assert.ok(t.text().includes('Group: Blocked'));
  const s = t.q('select').find((x) => x.hasAttribute('data-concept'));
  s.value = 'e.one\u0000a';
  t.btn('Choose').click();
  assert.ok(t.text().includes('Group: Not ready: owner revisions are open'));
  assert.ok(t.text().includes('e.three.c becomes a user of e.one.a'));
});

test('7 Save is refused before Compose and when not ready; a ready compose saves group then pathway', () => {
  const t = setup();
  t.btn('Save to workspace').click();
  assert.equal(t.said.at(-1), COMPOSE_FIRST);
  const u = setup(TWO());
  ready(u);
  u.btn('Save to workspace').click();
  assert.equal(u.said.at(-1), CANNOT_SAVE);
  assert.equal(u.saved.length, 0);
  const s = u.q('select').find((x) => x.hasAttribute('data-concept'));
  s.value = 'e.one\u0000a';
  u.btn('Choose').click();
  u.btn('Save to workspace').click();
  assert.equal(u.said.at(-1), CANNOT_SAVE);
  assert.equal(u.saved.length, 0);
  ready(t);
  t.btn('Save to workspace').click();
  assert.deepEqual(t.saved.map((a) => a.manifest.type), ['element-group', 'pathway']);
  assert.equal(t.said.at(-1), 'Saved element-group. Saved pathway.');
});

test('8 hostile strings land as text and create no node', () => {
  const bad = '<img src=x onerror=1>';
  const t = setup();
  t.btn('New composition').click();
  t.fill();
  t.set('name', bad);
  t.set('pathwayName', bad);
  K.forEach(t.pick);
  t.btn('Compose').click();
  assert.equal(t.document.querySelectorAll('img, b').length, 0);
  assert.equal(t.name('name').value, bad);
});
