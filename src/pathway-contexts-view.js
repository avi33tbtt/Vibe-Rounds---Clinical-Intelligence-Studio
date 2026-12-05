// PATHWAY COMPOSER VIEW, CONTEXTS (row F15c): contexts, element membership, the agreement report and a Propose button. Not wired (F16).
// Prototype. Synthetic data only. Not for clinical use.
//
// The view holds no form state and calls no model function: it renders the form and the report rows it is given (F16 computes them
// with `contextReport`) and reports each change through `onEdit`. Text reaches the page only through textContent or a control's
// .value (vendored ccis-app-dom.js). One change and one click listener; no inline handlers. Grouping labels only: nothing here blocks or advises.
import { makeDom } from '../vendor/ccis/ccis-app-dom.js';
import { KNOWN_CONTEXTS } from '../vendor/ccis/ccis-validator-concept.js';
import { READ_ONLY } from './pathway-form-view.js';
import { plainErrorNode } from './plain-error-node.js';

export const MISMATCH = 'The question set tags and the contexts differ.';
export const PROPOSE_NOTE = 'Adds missing contexts from the tags on the question sets; removes nothing.';
const list = (a) => (a.length === 0 ? '(none)' : a.join(', '));

export function mountPathwayContexts({ document, root, onEdit = () => {} }) {
  const { el } = makeDom(document);
  const area = el('div');
  area.setAttribute('data-where', 'contexts');
  root.append(area);
  let controls = [];

  const mark = (node, edit, a = {}) => {
    node.setAttribute('data-edit', edit);
    for (const [k, v] of Object.entries(a)) node.setAttribute(`data-${k}`, String(v));
    controls.push(node);
    return node;
  };
  const button = (title, edit, a) => { const b = mark(el('button', title), edit, a); b.type = 'button'; return b; };

  function setForm(form, { report = [] } = {}) {
    controls = [];
    const kids = [];
    if (!form.editable) kids.push(el('p', READ_ONLY));
    if (form.contexts.length === 0) kids.push(el('p', 'No contexts yet.', 'muted'));
    form.contexts.forEach((c, i) => {
      const d = el('details', undefined, 'card');
      d.setAttribute('data-where', `contexts.${i}`);
      d.open = true;
      const label = el('label', 'label: ');
      const input = mark(el('input'), 'context-label', { index: i });
      input.type = 'text';
      input.value = c.label;
      label.append(input);
      d.append(el('summary', `Context ${i + 1}: ${c.id}`), label);
      for (const e of form.elements) {
        const box = mark(el('input'), 'context-element', { index: i, id: e.id });
        box.type = 'checkbox';
        box.checked = c.elements.includes(e.id);
        const l = el('label');
        l.append(box, el('span', ` ${e.id} `));
        d.append(l);
      }
      const acts = el('div', undefined, 'actions');
      acts.append(button('Remove context', 'remove-context', { index: i }));
      d.append(acts);
      kids.push(d);
    });
    const used = new Set(form.contexts.map((c) => c.id));
    const select = mark(el('select'), 'tag');
    for (const t of KNOWN_CONTEXTS.filter((x) => !used.has(x))) { const o = el('option', t); o.value = t; select.append(o); }
    const add = el('div', undefined, 'actions');
    add.append(el('label', 'add context: '), select, button('Add context', 'add-context'));
    kids.push(add);
    const rows = report.map((r) => {
      const tr = el('tr', undefined, r.agrees === false ? 'mismatch' : undefined);
      tr.append(el('td', r.element), el('td', r.tags === null ? 'not loaded' : list(r.tags)), el('td', list(r.listedUnder)), el('td', r.agrees === null ? 'Unknown' : r.agrees ? 'Yes' : 'No'));
      if (r.agrees === false) tr.append(el('td', MISMATCH));
      return tr;
    });
    const head = el('tr');
    head.append(...['question set', 'tags', 'listed under', 'agrees'].map((h) => el('th', h)));
    const table = el('table'), body = el('tbody');
    body.append(...rows);
    table.append(el('thead'), body);
    table.firstChild.append(head);
    kids.push(el('p', 'Agreement report'), table, button('Propose contexts', 'propose'), el('p', PROPOSE_NOTE, 'muted'));
    area.replaceChildren(...kids);
    if (!form.editable) for (const c of controls) c.disabled = true;
  }

  function showErrors(errors) {
    for (const x of area.querySelectorAll('[data-error]')) x.remove();
    for (const x of area.querySelectorAll('[aria-invalid]')) x.removeAttribute('aria-invalid');
    area.removeAttribute('aria-invalid');
    for (const e of errors) {
      const note = plainErrorNode(el, e);
      note.setAttribute('data-error', 'true');
      const at = [area, ...area.querySelectorAll('[data-where]')].find((c) => c.getAttribute('data-where') === e.where);
      if (!at) { area.append(note); continue; }
      at.setAttribute('aria-invalid', 'true');
      if (at === area) area.prepend(note); else at.firstChild.after(note);
    }
  }

  const send = (t) => {
    const kind = t.getAttribute('data-edit'), index = Number(t.getAttribute('data-index'));
    if (kind === 'context-label') onEdit({ kind, index, value: t.value });
    else if (kind === 'context-element') onEdit({ kind, index, id: t.getAttribute('data-id'), on: t.checked === true });
    else if (t.tagName !== 'BUTTON') return;
    else if (kind === 'remove-context') onEdit({ kind, index });
    else if (kind === 'propose') onEdit({ kind });
    else if (kind === 'add-context') {
      const s = controls.find((c) => c.getAttribute('data-edit') === 'tag');
      if (s && s.value !== '') onEdit({ kind, tag: s.value });
    }
  };
  root.addEventListener('change', (e) => { if (e.target.tagName !== 'BUTTON') send(e.target); });
  root.addEventListener('click', (e) => { if (e.target.tagName === 'BUTTON') send(e.target); });

  return { setForm, showErrors, clear: () => { controls = []; area.replaceChildren(); } };
}
