// Row F21: analytics attach view in jsdom (not wired). Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { newPathwayForm } from '../src/pathway-form.js';
import { mountAnalyticsAttach, STATIC_NOTE, BLOCKS, BLOCKED } from '../src/analytics-attach-view.js';
import { READ_ONLY } from '../src/pathway-form-view.js';

const NEW = () => JSON.parse(JSON.stringify(newPathwayForm()));
const withA = (items, editable = true) => ({ ...NEW(), editable, analytics: items });
const ITEM = (id, requirement, pin = { range: '0.1.0' }) => ({ ref: { type: 'analytics-package', id, ...pin }, requirement, kept: {} });
const AVAIL = [{ id: 'demo.an', version: '0.1.0' }, { id: 'demo.bn', version: '0.2.0' }];
const row = (id, outcome, label, blocks, needed = []) => ({ id, requirement: 'required', outcome, outcomeLabel: label, needed, blocks });
const REPORT = (packages, blocked = false) => ({ ok: true, resultForm: 'ccis-compatibility-static/1', pathway: { outcome: 'compatible', outcomeLabel: 'Compatible', needed: [] }, dataReadiness: 'not-assessed', packages, blocked });

const setup = (form = withA([ITEM('demo.an', 'optional')]), opts = { available: AVAIL, report: null }) => {
  const dom = new JSDOM('<!doctype html><body><div id="r"></div></body>');
  const { document } = dom.window;
  const events = [];
  const view = mountAnalyticsAttach({ document, root: document.getElementById('r'), onEdit: (e) => events.push(e) });
  view.setForm(form, opts);
  const fire = (n, t) => n.dispatchEvent(new dom.window.Event(t, { bubbles: true }));
  const q = (s) => [...document.querySelectorAll(s)];
  const btn = (title) => q('button').filter((b) => b.textContent === title);
  return { document, events, view, fire, q, btn };
};
const text = (q) => q('p').map((p) => p.textContent);

test('1 empty form says none attached and the add control lists only available packages', () => {
  const { q } = setup(withA([]));
  assert.ok(text(q).includes('No analytics attached.'));
  assert.deepEqual(q('[data-edit="pick"] option').map((o) => o.value), ['demo.an', 'demo.bn']);
  const used = setup().q('[data-edit="pick"] option').map((o) => o.value);
  assert.deepEqual(used, ['demo.bn']);
});

test('2 attached rows show id, version and requirement; a version pin is read too', () => {
  const { q } = setup(withA([ITEM('demo.an', 'required'), ITEM('demo.bn', 'optional', { version: '0.2.0' })]));
  const rows = q('[data-where^="analytics."]');
  assert.equal(rows.length, 2);
  assert.ok(rows[0].textContent.includes('demo.an 0.1.0'));
  assert.ok(rows[1].textContent.includes('demo.bn 0.2.0'));
  assert.deepEqual(q('[data-edit="requirement"]').map((s) => s.value), ['required', 'optional']);
});

test('3 Attach, requirement change and Detach send the exact events; Attach with nothing chosen sends nothing', () => {
  const { q, btn, fire, events } = setup();
  const r = q('[data-edit="requirement"]')[0]; r.value = 'required'; fire(r, 'change');
  fire(btn('Detach')[0], 'click');
  const nr = q('[data-edit="new-requirement"]')[0]; nr.value = 'required';
  fire(btn('Attach')[0], 'click');
  assert.deepEqual(events, [{ kind: 'requirement', id: 'demo.an', requirement: 'required' }, { kind: 'detach', id: 'demo.an' }, { kind: 'attach', id: 'demo.bn', requirement: 'required' }]);
  const none = setup(withA([]), { available: [], report: null });
  none.fire(none.btn('Attach')[0], 'click');
  assert.deepEqual(none.events, []);
});

test('4 report rows show label and needed lines, BLOCKS only on a blocking row', () => {
  const report = REPORT([row('demo.an', 'incompatible', 'Incompatible', true, ['Hold analytics-package "demo.an".']), row('demo.bn', 'compatible', 'Compatible', false)], true);
  const { q } = setup(withA([ITEM('demo.an', 'required'), ITEM('demo.bn', 'required')]), { available: [], report });
  const [a, b] = q('[data-where^="analytics."]');
  assert.ok(a.textContent.includes('Incompatible') && a.textContent.includes('Hold analytics-package') && a.textContent.includes(BLOCKS));
  assert.ok(b.textContent.includes('Compatible') && !b.textContent.includes(BLOCKS));
});

test('5 blocked shows the line, data readiness reads Not assessed, the static note is always there', () => {
  const blocked = setup(withA([ITEM('demo.an', 'required')]), { available: [], report: REPORT([row('demo.an', 'incompatible', 'Incompatible', true)], true) });
  assert.ok(text(blocked.q).includes(BLOCKED));
  assert.ok(text(blocked.q).includes('Data readiness: Not assessed'));
  assert.ok(text(blocked.q).includes(STATIC_NOTE));
  const ok = setup(withA([ITEM('demo.an', 'optional')]), { available: [], report: REPORT([row('demo.an', 'compatible', 'Compatible', false)]) });
  assert.ok(!text(ok.q).includes(BLOCKED));
  assert.ok(text(setup().q).includes(STATIC_NOTE));
});

test('6 a failed report shows its error sentences and no report rows', () => {
  const report = { ok: false, errors: [{ code: 'S-003', where: 'form', sentence: 'The value is not allowed here.' }] };
  const { q } = setup(withA([ITEM('demo.an', 'required')]), { available: [], report });
  assert.ok(text(q).includes('A part of an item has the wrong kind of value.'));
  assert.ok(text(q).includes('Code: S-003') && text(q).includes('Program wording: The value is not allowed here.'));
  assert.ok(q('[data-error] details summary, .error details summary').length === 1); // the code sits in a collapsed Details
  assert.ok(!text(q).some((t) => t.startsWith('Pathway:') || t.startsWith('Data readiness')));
});

test('7 a read-only form disables every control and says so', () => {
  const { q } = setup(withA([ITEM('demo.an', 'optional')], false));
  assert.ok(text(q).includes(READ_ONLY));
  assert.ok(q('[data-edit]').length > 0 && q('[data-edit]').every((c) => c.disabled === true));
});

test('8 hostile strings stay text; showErrors marks a place; no inline handlers or storage', () => {
  const evil = '<img src=x onerror=alert(1)>';
  const report = REPORT([row(evil, 'incompatible', evil, true, [evil])], true);
  const { q, view, document } = setup(withA([ITEM(evil, 'required')]), { available: [{ id: evil, version: '<b>1</b>' }], report });
  assert.equal(q('img').length + q('b').length + q('script').length, 0);
  assert.ok(document.body.textContent.includes(evil));
  view.showErrors([{ code: 'P-011', where: 'analytics.0', sentence: 'That is not an analytics package.' }]);
  assert.equal(q('[data-where="analytics.0"]')[0].getAttribute('aria-invalid'), 'true');
  assert.equal(q('[data-error]').length, 1);
  const src = readFileSync(new URL('../src/analytics-attach-view.js', import.meta.url), 'utf8');
  assert.ok(!/innerHTML|outerHTML|insertAdjacentHTML|localStorage|sessionStorage|fetch\(|Date\.now|onclick/.test(src));
});
