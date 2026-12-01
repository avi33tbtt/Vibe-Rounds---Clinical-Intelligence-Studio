// PATHWAY COMPOSER VIEW, BASICS (row F15a): texts, exclusions, picked elements, errors. Not wired into index.html (F16 does that).
// Prototype. Synthetic data only. Not for clinical use.
//
// The view holds no form state and calls no model function: it renders the form it is given and reports each change through
// `onEdit`. Text reaches the page only through textContent or a control's .value (vendored ccis-app-dom.js). One change and one
// click listener, added with addEventListener; no inline handlers. Sections and contexts are F15b and F15c.
import { makeDom } from '../vendor/ccis/ccis-app-dom.js';
import { PATHWAY_TEXT_NAMES } from './pathway-form.js';
import { plainErrorNode } from './plain-error-node.js';

export const READ_ONLY = 'Only a draft can be edited.';
export const KEPT_NOTE = 'Also holds members this form does not edit.';
const LONG = ['scope', 'intendedUse'];
const lines = (v) => String(v).split('\n').filter((l) => l.trim() !== '');

export function mountPathwayBasics({ document, root, onEdit = () => {} }) {
  const { el } = makeDom(document);
  const area = el('div');
  area.setAttribute('data-where', 'form');
  root.append(area);
  let controls = [];

  const mark = (node, edit, name, where, id) => {
    node.setAttribute('data-edit', edit);
    if (name !== undefined) node.setAttribute('data-name', name);
    if (where !== undefined) node.setAttribute('data-where', where);
    if (id !== undefined) node.setAttribute('data-id', id);
    controls.push(node);
    return node;
  };
  const labelled = (title, node) => { const l = el('label', `${title}: `); l.append(node); return l; };
  const field = (tag, value, edit, name, where) => { const n = mark(el(tag), edit, name, where); if (tag === 'input') n.type = 'text'; n.value = String(value); return n; };
  const button = (title, edit, id) => { const b = mark(el('button', title), edit, undefined, undefined, id); b.type = 'button'; return b; };

  function setForm(form, { available = [] } = {}) {
    controls = [];
    const kids = [];
    if (!form.editable) kids.push(el('p', READ_ONLY));
    for (const n of PATHWAY_TEXT_NAMES) kids.push(labelled(n, field(LONG.includes(n) ? 'textarea' : 'input', form.text[n], 'text', n, `text.${n}`)), el('br'));
    kids.push(labelled('exclusions (one per line)', field('textarea', form.exclusions.join('\n'), 'exclusions', undefined, 'exclusions')));
    const list = el('ul');
    form.elements.forEach((e, i) => {
      const li = el('li', `${e.id} (${e.range}) `);
      li.setAttribute('data-where', `elements.${i}`);
      li.append(button('Remove', 'remove-element', e.id));
      list.append(li);
    });
    const picked = new Set(form.elements.map((e) => e.id));
    const select = mark(el('select'), 'pick', undefined, 'pick');
    for (const a of available.filter((x) => !picked.has(x.id))) { const o = el('option', `${a.id} (${a.version})`); o.value = a.id; select.append(o); }
    kids.push(el('p', 'Question sets'), list, labelled('add question set', select), button('Add question set', 'add-element'));
    if (Object.keys(form.kept.root).length > 0) kids.push(el('p', KEPT_NOTE, 'muted'));
    kids.push(el('p', `Stages: ${form.stages.length} (not edited here).`, 'muted'));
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
    const kind = attr(t, 'data-edit'), name = attr(t, 'data-name');
    if (kind === 'text' && PATHWAY_TEXT_NAMES.includes(name)) onEdit({ kind, name, value: t.value });
    else if (kind === 'exclusions') onEdit({ kind, value: lines(t.value) });
    else if (kind === 'remove-element' && t.tagName === 'BUTTON') onEdit({ kind, id: attr(t, 'data-id') });
    else if (kind === 'add-element' && t.tagName === 'BUTTON') {
      const s = controls.find((c) => attr(c, 'data-edit') === 'pick');
      if (s && s.value !== '') onEdit({ kind, id: s.value });
    }
  };
  root.addEventListener('change', (e) => { if (e.target.tagName !== 'BUTTON') send(e.target); });
  root.addEventListener('click', (e) => { if (e.target.tagName === 'BUTTON') send(e.target); });

  return { setForm, showErrors, clear: () => { controls = []; area.replaceChildren(); } };
}
