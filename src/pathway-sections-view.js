// PATHWAY COMPOSER VIEW, SECTIONS (row F15b): sections and their items with the F14b operations as buttons. Not wired (F16).
// Prototype. Synthetic data only. Not for clinical use.
//
// The view holds no form state and calls no model function: it renders the form it is given and reports each change through
// `onEdit`. Text reaches the page only through textContent or a control's .value (vendored ccis-app-dom.js). One change and one
// click listener; no inline handlers. Element items have no Remove here: they leave through the basics view (F15a).
import { makeDom } from '../vendor/ccis/ccis-app-dom.js';
import { SECTION_NAMES } from '../vendor/ccis/ccis-validator-entryform.js';
import { READ_ONLY } from './pathway-form-view.js';
import { plainErrorNode } from './plain-error-node.js';

export const ORDER_NOTE = 'Sections are built in this order. Use Move section up and Move section down to change it.';
export const EMPTY_NOTE = 'Empty sections are left out when the pathway is built.';

export function mountPathwaySections({ document, root, onEdit = () => {} }) {
  const { el } = makeDom(document);
  const area = el('div');
  area.setAttribute('data-where', 'form');
  root.append(area);
  let controls = [], counts = [];

  const mark = (node, edit, a = {}) => {
    node.setAttribute('data-edit', edit);
    for (const [k, v] of Object.entries(a)) node.setAttribute(`data-${k}`, String(v));
    controls.push(node);
    return node;
  };
  const button = (title, edit, a) => { const b = mark(el('button', title), edit, a); b.type = 'button'; return b; };
  const input = (value, edit, a) => { const i = mark(el('input'), edit, a); i.type = 'text'; i.value = value; return i; };
  const select = (pairs, edit, a) => { const s = mark(el('select'), edit, a); for (const [v, t] of pairs) { const o = el('option', t); o.value = v; s.append(o); } return s; };

  function setForm(form) {
    controls = [];
    counts = form.sections.map((s) => s.items.length);
    const kids = [];
    const n = form.sections.length;
    if (!form.editable) kids.push(el('p', READ_ONLY));
    // Row U3.4c1: a numbered overview of the sections in build order, above the section forms. Read only: it holds no control and no data-edit.
    kids.push(el('h3', 'Sections'));
    if (n > 0) {
      const order = el('ul', undefined, 'order'); // the DOM helper has no ol; the numbers come from the .order style
      form.sections.forEach((s, i) => order.append(el('li', `${s.id}: ${s.label === '' ? '(no label)' : s.label} (${s.items.length} ${s.items.length === 1 ? 'item' : 'items'})`)));
      kids.push(el('p', ORDER_NOTE, 'muted'), order);
    }
    form.sections.forEach((s, i) => {
      const d = el('details', undefined, 'card');
      d.setAttribute('data-where', `sections.${i}`);
      d.open = true;
      d.append(el('summary', `Section ${i + 1}: ${s.id}`), el('label', 'label: '));
      d.lastChild.append(input(s.label, 'rename-section', { index: i }));
      if (s.items.length === 0) d.append(el('p', EMPTY_NOTE, 'muted'));
      const list = el('ul');
      s.items.forEach((it, j) => {
        const li = el('li', it.kind === 'element' ? `Question set: ${it.element} ` : `Section item: ${it.section} `);
        const at = { section: i, item: j };
        if (j > 0) li.append(button('Up', 'move-item', { ...at, delta: -1 }));
        if (j < s.items.length - 1) li.append(button('Down', 'move-item', { ...at, delta: 1 }));
        if (it.kind === 'section') li.append(button('Remove', 'remove-section-item', at));
        if (n > 1) li.append(select([['', '(move to section)'], ...form.sections.map((o, k) => [String(k), o.id]).filter(([k]) => Number(k) !== i)], 'move-to', at));
        list.append(li);
      });
      d.append(list, select(SECTION_NAMES.map((x) => [x, x]), 'section-name', { index: i }), button('Add section item', 'add-section-item', { index: i }));
      if (i > 0) d.append(button('Move section up', 'move-section', { index: i, delta: -1 }));
      if (i < n - 1) d.append(button('Move section down', 'move-section', { index: i, delta: 1 }));
      d.append(button('Remove section', 'remove-section', { index: i }));
      kids.push(d);
    });
    kids.push(el('p', 'New section'), input('', 'new-id', {}), input('', 'new-label', {}), button('Add section', 'add-section', {}));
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

  const num = (t, n) => Number(t.getAttribute(`data-${n}`));
  const send = (t) => {
    const kind = t.getAttribute('data-edit'), isBtn = t.tagName === 'BUTTON';
    const at = { section: num(t, 'section'), item: num(t, 'item') };
    if (kind === 'rename-section') onEdit({ kind, index: num(t, 'index'), value: t.value });
    else if (kind === 'move-to' && t.value !== '') onEdit({ kind: 'move-item', from: at, to: { section: Number(t.value), item: counts[Number(t.value)] } });
    else if (!isBtn) return;
    else if (kind === 'move-item') onEdit({ kind, from: at, to: { section: at.section, item: at.item + num(t, 'delta') } });
    else if (kind === 'remove-section-item') onEdit({ kind, at });
    else if (kind === 'move-section') onEdit({ kind, index: num(t, 'index'), delta: num(t, 'delta') });
    else if (kind === 'remove-section') onEdit({ kind, index: num(t, 'index') });
    else if (kind === 'add-section-item') {
      const s = controls.find((c) => c.getAttribute('data-edit') === 'section-name' && c.getAttribute('data-index') === t.getAttribute('data-index'));
      if (s) onEdit({ kind, index: num(t, 'index'), name: s.value });
    } else if (kind === 'add-section') {
      const v = (name) => controls.find((c) => c.getAttribute('data-edit') === name).value;
      if (v('new-id') !== '' && v('new-label') !== '') onEdit({ kind, id: v('new-id'), label: v('new-label') });
    }
  };
  root.addEventListener('change', (e) => { if (e.target.tagName !== 'BUTTON') send(e.target); });
  root.addEventListener('click', (e) => { if (e.target.tagName === 'BUTTON') send(e.target); });

  return { setForm, showErrors, clear: () => { controls = []; counts = []; area.replaceChildren(); } };
}
