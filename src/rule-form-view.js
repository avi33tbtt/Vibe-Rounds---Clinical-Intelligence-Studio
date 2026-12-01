// RULE BUILDER VIEW, BASICS (row F24a): texts, scope, inputs, parameters, errors. Not wired into index.html (F26 does that).
// Prototype. Synthetic data only. Not for clinical use.
//
// The view holds no form state and calls no model function: it renders the form it is given and reports each change through
// `onEdit`. Text reaches the page only through textContent or a control's .value (vendored ccis-app-dom.js). One change and one
// click listener, added with addEventListener; no inline handlers. There is no control for a parameter value, a default or an
// enabled state (rule 3). Rules are F24b, tests and coverage F24c.
import { makeDom } from '../vendor/ccis/ccis-app-dom.js';
import { READ_MODES, PARAMETER_KINDS_RULES } from '../vendor/ccis/ccis-sdk-rules.js';
import { RULE_TEXT_NAMES, INPUT_NAMES, PARAMETER_NAMES } from './rule-form.js';
import { plainErrorNode } from './plain-error-node.js';

export const READ_ONLY = 'Only a draft can be edited.';
export const KEPT_NOTE = 'Also holds members this form does not edit.';
export const PARAMETER_NOTE = 'A parameter is declared only. It is disabled by default.';
export const SCOPE_NOTE = 'Data-quality rules only.';
const LONG = ['sourceNote', 'origin', 'basis'];
const SELECTS = { read: READ_MODES, kind: PARAMETER_KINDS_RULES };
// Display words for the input boxes; the edit names (id, concept, element, read) are unchanged.
const INPUT_LABELS = Object.freeze({ concept: 'clinical item', element: 'question set' });
const words = (v) => String(v).split(/\s+/).filter((w) => w !== '');

export function mountRuleBasics({ document, root, onEdit = () => {} }) {
  const { el } = makeDom(document);
  const area = el('div');
  area.setAttribute('data-where', 'form');
  root.append(area);
  let controls = [];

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
  const row = (where, parts, remove) => { const li = el('li'); li.setAttribute('data-where', where); li.append(...parts, remove); return li; };

  function setForm(form, { available = [] } = {}) {
    controls = [];
    const kids = [];
    if (!form.editable) kids.push(el('p', READ_ONLY));
    kids.push(el('p', SCOPE_NOTE, 'muted'));
    for (const n of RULE_TEXT_NAMES) kids.push(labelled(n, field(LONG.includes(n) ? 'textarea' : 'input', form.text[n], { edit: 'text', name: n, where: `text.${n}` })), el('br'));

    const scope = el('ul');
    form.scope.forEach((r, i) => {
      const li = el('li', `${r.id} (${r.range ?? r.version}) `);
      li.setAttribute('data-where', `scope.${i}`);
      li.append(button('Remove', { edit: 'remove-pathway', id: r.id }));
      scope.append(li);
    });
    const inScope = new Set(form.scope.map((r) => r.id));
    const pick = mark(el('select'), { edit: 'pick', where: 'pick' });
    for (const a of available.filter((x) => !inScope.has(x.id))) { const o = el('option', `${a.id} (${a.version})`); o.value = a.id; pick.append(o); }
    kids.push(el('p', 'Pathways'), scope, labelled('add pathway', pick), button('Add pathway', { edit: 'add-pathway' }));

    const inputs = el('ul');
    form.inputs.forEach((x, i) => inputs.append(row(`inputs.${i}`,
      [...['id', 'concept', 'element'].map((n) => labelled(INPUT_LABELS[n] ?? n, field('input', x[n] ?? '', { edit: 'input', name: n, index: i }))), labelled('read', select(SELECTS.read, x.read, { edit: 'input', name: 'read', index: i }))],
      button('Remove', { edit: 'remove-input', index: i }))));
    kids.push(el('p', 'Inputs'), inputs, button('Add input', { edit: 'add-input' }));

    const params = el('ul');
    form.parameters.forEach((p, i) => params.append(row(`parameters.${i}`,
      [...['id', 'label', 'suppliedBy'].map((n) => labelled(n, field('input', p[n], { edit: 'parameter', name: n, index: i }))),
        labelled('units (words)', field('input', (p.units ?? []).join(' '), { edit: 'parameter', name: 'units', index: i })), labelled('kind', select(SELECTS.kind, p.kind, { edit: 'parameter', name: 'kind', index: i }))],
      button('Remove', { edit: 'remove-parameter', index: i }))));
    kids.push(el('p', 'Parameters'), el('p', PARAMETER_NOTE, 'muted'), params, button('Add parameter', { edit: 'add-parameter' }));

    if (Object.keys(form.kept.root).length > 0) kids.push(el('p', KEPT_NOTE, 'muted'));
    kids.push(el('p', `Rules: ${form.rules.length}, tests: ${form.tests.length} (edited below).`, 'muted'));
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
    const kind = attr(t, 'data-edit'), name = attr(t, 'data-name'), index = Number(attr(t, 'data-index')), button = t.tagName === 'BUTTON';
    if (kind === 'text' && RULE_TEXT_NAMES.includes(name)) onEdit({ kind, name, value: t.value });
    else if (kind === 'input' && INPUT_NAMES.includes(name)) onEdit({ kind, index, name, value: t.value });
    else if (kind === 'parameter' && PARAMETER_NAMES.includes(name)) onEdit({ kind, index, name, value: name === 'units' ? words(t.value) : t.value });
    else if (button && kind === 'remove-pathway') onEdit({ kind, id: attr(t, 'data-id') });
    else if (button && kind === 'add-pathway') { const s = controls.find((c) => attr(c, 'data-edit') === 'pick'); if (s && s.value !== '') onEdit({ kind, id: s.value }); }
    else if (button && ['add-input', 'add-parameter'].includes(kind)) onEdit({ kind });
    else if (button && ['remove-input', 'remove-parameter'].includes(kind)) onEdit({ kind, index });
  };
  root.addEventListener('change', (e) => { if (e.target.tagName !== 'BUTTON') send(e.target); });
  root.addEventListener('click', (e) => { if (e.target.tagName === 'BUTTON') send(e.target); });

  return { setForm, showErrors, clear: () => { controls = []; area.replaceChildren(); } };
}
