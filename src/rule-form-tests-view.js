// RULE BUILDER VIEW, TESTS AND COVERAGE (row F24c): the synthetic tests of the rule pack form and the coverage report. Not wired into
// index.html (F26 does that). Prototype. Synthetic data only. Not for clinical use.
//
// The view holds no form state, calls no model function and computes no coverage: it renders the form and the coverage it is given and
// reports each change through `onEdit`. Text reaches the page only through textContent or a control's .value (vendored ccis-app-dom.js).
// A fixture is a name only (rule 1). The only checkboxes enable a declared parameter for one test; there is no value input (rule 3).
import { makeDom } from '../vendor/ccis/ccis-app-dom.js';
import { TEST_EXPECTS, TEST_EDIT_NAMES, MAX_TESTS } from './rule-form-tests.js';
import { READ_ONLY } from './rule-form-view.js';
import { plainErrorNode } from './plain-error-node.js';

export const COVERAGE_NOTE = 'Coverage is a report. It never adds a test.';
export const FIXTURE_NOTE = 'A fixture is a name only. It holds no patient data.';
export const NEED_RULES = 'Add a rule first.';

export function mountRuleTests({ document, root, onEdit = () => {} }) {
  const { el } = makeDom(document);
  const area = el('div');
  area.setAttribute('data-where', 'form');
  root.append(area);
  let controls = [];
  let ruleIds = [];

  const mark = (node, attrs) => {
    for (const [k, v] of Object.entries(attrs)) if (v !== undefined) node.setAttribute(`data-${k}`, String(v));
    controls.push(node);
    return node;
  };
  const labelled = (title, node) => { const l = el('label', `${title}: `); l.append(node); return l; };
  const input = (value, attrs) => { const n = mark(el('input'), attrs); n.type = 'text'; n.value = String(value); return n; };
  const button = (title, attrs) => { const b = mark(el('button', title), attrs); b.type = 'button'; return b; };
  const select = (values, value, attrs) => {
    const s = mark(el('select'), attrs);
    for (const v of values) { const o = el('option', v); o.value = v; s.append(o); }
    s.value = value;
    return s;
  };
  const box = (id, on, i) => {
    const c = mark(el('input'), { edit: 'test-enable', index: i, parameter: id });
    c.type = 'checkbox'; c.checked = on;
    return labelled(`${id} (enabled for this test only)`, c);
  };

  function testRow(t, i, params) {
    const li = el('li');
    li.setAttribute('data-where', `tests.${i}`);
    const on = new Set((Array.isArray(t.enables) ? t.enables : []).map((e) => e?.parameter));
    li.append(labelled('id', input(t.id, { edit: 'test', name: 'id', index: i })),
      labelled('rule', select([...new Set([...ruleIds, t.rule])], t.rule, { edit: 'test', name: 'rule', index: i })),
      labelled('fixture', input(t.fixture, { edit: 'test', name: 'fixture', index: i })),
      labelled('expect', select(TEST_EXPECTS, t.expect, { edit: 'test', name: 'expect', index: i })),
      ...params.map((p) => box(p, on.has(p), i)), button('Remove', { edit: 'remove-test', index: i }));
    return li;
  }

  function setForm(form, { coverage = [] } = {}) {
    controls = [];
    ruleIds = form.rules.map((r) => r.id);
    const params = form.parameters.map((p) => p.id);
    const kids = [];
    if (!form.editable) kids.push(el('p', READ_ONLY));
    kids.push(el('p', FIXTURE_NOTE, 'muted'));
    const list = el('ul');
    form.tests.forEach((t, i) => list.append(testRow(t, i, params)));
    kids.push(el('p', 'Tests'), list);
    if (form.tests.length < MAX_TESTS) {
      const add = button('Add test', { edit: 'add-test' });
      kids.push(labelled('rule', select(ruleIds, ruleIds[0] ?? '', { edit: 'pick-rule' })), add);
      if (ruleIds.length === 0) { add.disabled = true; kids.push(el('p', NEED_RULES, 'muted')); }
    }
    const cover = el('ul');
    for (const c of coverage) cover.append(el('li', c.missing.length === 0 ? `${c.rule}: Covered.` : `${c.rule}: Missing: ${c.missing.join(', ')}`));
    kids.push(el('p', 'Coverage'), el('p', COVERAGE_NOTE, 'muted'), cover);
    area.replaceChildren(...kids);
    if (!form.editable) for (const c of controls) c.disabled = true;
  }

  function showErrors(errors) {
    for (const n of area.querySelectorAll('[data-error]')) n.remove();
    for (const n of area.querySelectorAll('[aria-invalid]')) n.removeAttribute('aria-invalid');
    area.removeAttribute('aria-invalid');
    for (const e of errors) {
      const note = plainErrorNode(el, e);
      note.setAttribute('data-error', 'true');
      const at = [area, ...area.querySelectorAll('[data-where]')].find((c) => c.getAttribute('data-where') === e.where);
      if (!at) { area.append(note); continue; }
      at.setAttribute('aria-invalid', 'true');
      if (at === area) area.prepend(note); else at.after(note);
    }
  }

  const attr = (t, n) => (t && typeof t.getAttribute === 'function' ? t.getAttribute(n) : null);
  const send = (t) => {
    const kind = attr(t, 'data-edit'), name = attr(t, 'data-name'), index = Number(attr(t, 'data-index')), isButton = t.tagName === 'BUTTON';
    if (kind === 'test' && TEST_EDIT_NAMES.includes(name)) onEdit({ kind, index, name, value: t.value });
    else if (kind === 'test-enable') {
      const mine = controls.filter((c) => attr(c, 'data-edit') === 'test-enable' && Number(attr(c, 'data-index')) === index && c.checked);
      onEdit({ kind: 'test-enables', index, parameters: mine.map((c) => attr(c, 'data-parameter')) });
    } else if (isButton && kind === 'remove-test') onEdit({ kind, index });
    else if (isButton && kind === 'add-test') {
      const r = controls.find((c) => attr(c, 'data-edit') === 'pick-rule');
      if (r && r.value !== '') onEdit({ kind, rule: r.value });
    }
  };
  root.addEventListener('change', (e) => { if (e.target.tagName !== 'BUTTON') send(e.target); });
  root.addEventListener('click', (e) => { if (e.target.tagName === 'BUTTON') send(e.target); });

  return { setForm, showErrors, clear: () => { controls = []; ruleIds = []; area.replaceChildren(); } };
}
