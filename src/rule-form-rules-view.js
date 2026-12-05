// RULE BUILDER VIEW, RULES (row F24b): the rules list of the rule pack form. Not wired into index.html (F26 does that).
// Prototype. Synthetic data only. Not for clinical use.
//
// The view holds no form state and calls no model function: it renders the form it is given and reports each change through
// `onEdit`. Text reaches the page only through textContent or a control's .value (vendored ccis-app-dom.js). One change and one
// click listener; no inline handlers. There is no control for a condition, a number or a literal (rule 3). Tests are F24c.
import { makeDom } from '../vendor/ccis/ccis-app-dom.js';
import { FORM_RULE_KINDS, RULE_EDIT_NAMES, MAX_RULES, ruleShape, ruleInputs } from './rule-form-rules.js';
import { READ_ONLY } from './rule-form-view.js';
import { plainErrorNode } from './plain-error-node.js';
import { ruleSentence } from './rule-sentence.js';

export const RULE_NOTE = 'A rule describes what to check. It never changes data.';
export const KEPT_RULE = 'Kept as it is. It can only be removed.';
export const NEED_INPUTS = 'Declare inputs first.';
const SEVERITIES = ['info', 'attention'];
const NEEDED = { missing: 1, conflicting: 2 };

export function mountRuleList({ document, root, onEdit = () => {} }) {
  const { el } = makeDom(document);
  const area = el('div');
  area.setAttribute('data-where', 'form');
  root.append(area);
  let controls = [];
  let inputIds = [];

  const mark = (node, attrs) => {
    for (const [k, v] of Object.entries(attrs)) if (v !== undefined) node.setAttribute(`data-${k}`, String(v));
    controls.push(node);
    return node;
  };
  const labelled = (title, node) => { const l = el('label', `${title}: `); l.append(node); return l; };
  const field = (tag, value, attrs) => { const n = mark(el(tag), attrs); if (tag === 'input') n.type = 'text'; n.value = String(value); return n; };
  const button = (title, attrs) => { const b = mark(el('button', title), attrs); b.type = 'button'; return b; };
  const select = (values, value, attrs) => {
    const s = mark(el('select'), attrs);
    for (const v of values) { const o = el('option', v); o.value = v; s.append(o); }
    s.value = value;
    return s;
  };

  function ruleRow(rule, i) {
    const li = el('li');
    li.setAttribute('data-where', `rules.${i}`);
    const kind = ruleShape(rule);
    if (kind === null) {
      li.append(el('p', ruleSentence(rule), 'rule-sentence'), el('span', `${rule.id} `), el('span', KEPT_RULE, 'muted'), button('Remove', { edit: 'remove-rule', index: i }));
      return li;
    }
    const slots = ruleInputs(rule).map((id, s) => labelled(`input ${s + 1}`, select([...new Set([...inputIds, id])], id, { edit: 'rule-input', index: i, slot: s })));
    li.append(el('p', ruleSentence(rule), 'rule-sentence'), el('span', `${kind} `), labelled('id', field('input', rule.id, { edit: 'rule', name: 'id', index: i })),
      labelled('severity', select(SEVERITIES, rule.severity, { edit: 'rule', name: 'severity', index: i })), ...slots,
      labelled('template', field('textarea', rule.message?.template ?? '', { edit: 'rule', name: 'template', index: i })),
      button('Remove', { edit: 'remove-rule', index: i }));
    return li;
  }

  function setForm(form) {
    controls = [];
    inputIds = form.inputs.map((x) => x.id);
    const kids = [];
    if (!form.editable) kids.push(el('p', READ_ONLY));
    kids.push(el('p', RULE_NOTE, 'muted'));
    const list = el('ul');
    form.rules.forEach((r, i) => list.append(ruleRow(r, i)));
    kids.push(el('p', 'Rules'), list);
    if (form.rules.length < MAX_RULES) {
      const add = button('Add rule', { edit: 'add-rule' });
      kids.push(labelled('kind', select(FORM_RULE_KINDS, FORM_RULE_KINDS[0], { edit: 'pick-kind' })), add);
      if (inputIds.length === 0) { add.disabled = true; kids.push(el('p', NEED_INPUTS, 'muted')); }
    }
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
    if (kind === 'rule' && RULE_EDIT_NAMES.includes(name)) onEdit({ kind, index, name, value: t.value });
    else if (kind === 'rule-input') {
      const mine = controls.filter((c) => attr(c, 'data-edit') === 'rule-input' && Number(attr(c, 'data-index')) === index);
      onEdit({ kind: 'rule-inputs', index, inputs: mine.map((c) => c.value) });
    } else if (isButton && kind === 'remove-rule') onEdit({ kind, index });
    else if (isButton && kind === 'add-rule') {
      const k = controls.find((c) => attr(c, 'data-edit') === 'pick-kind')?.value;
      if (FORM_RULE_KINDS.includes(k) && inputIds.length >= NEEDED[k]) onEdit({ kind, ruleKind: k, inputs: inputIds.slice(0, NEEDED[k]) });
    }
  };
  root.addEventListener('change', (e) => { if (e.target.tagName !== 'BUTTON') send(e.target); });
  root.addEventListener('click', (e) => { if (e.target.tagName === 'BUTTON') send(e.target); });

  return { setForm, showErrors, clear: () => { controls = []; inputIds = []; area.replaceChildren(); } };
}
