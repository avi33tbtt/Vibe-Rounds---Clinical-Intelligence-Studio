// COMPOSITION VIEW, INPUTS (row F18a): texts, exclusions and picked pathways. Not wired into index.html (F19 does that).
// Prototype. Synthetic data only. Not for clinical use.
//
// The view holds no composition state and calls no model function: it renders what it is given and reports each change through
// `onEdit`. Text reaches the page only through textContent or a control's .value (vendored ccis-app-dom.js). One change and one
// click listener, added with addEventListener; no inline handlers. Owner choices and results are F18b.
import { makeDom } from '../vendor/ccis/ccis-app-dom.js';
import { COMPOSITION_TEXT_NAMES } from './composition.js';

const LONG = ['scope', 'intendedUse', 'purpose', 'rationale'];
const PATHWAY_NAMES = ['pathwayId', 'pathwayName', 'pathwayVersion', 'scope', 'intendedUse'];
const lines = (v) => String(v).split('\n').filter((l) => l.trim() !== '');

export function mountCompositionInputs({ document, root, onEdit = () => {} }) {
  const { el } = makeDom(document);
  const area = el('div');
  area.setAttribute('data-where', 'composition');
  const note = el('p', '', 'error');
  root.append(note, area);
  let select = null;

  const mark = (node, edit, name, id) => {
    node.setAttribute('data-edit', edit);
    if (name !== undefined) node.setAttribute('data-name', name);
    if (id !== undefined) node.setAttribute('data-id', id);
    return node;
  };
  const labelled = (title, node) => { const l = el('label', `${title}: `); l.append(node); return l; };
  const field = (tag, value, edit, name) => { const n = mark(el(tag), edit, name); if (tag === 'input') n.type = 'text'; n.value = String(value); return n; };
  const button = (title, edit, id) => { const b = mark(el('button', title), edit, undefined, id); b.type = 'button'; return b; };
  const block = (title, kids) => { const d = el('details'); d.open = true; d.append(el('summary', title), ...kids); return d; };

  function setComposition(c, { available = [] } = {}) {
    const text = (n) => [labelled(n, field(LONG.includes(n) ? 'textarea' : 'input', c.text[n], 'text', n)), el('br')];
    const group = COMPOSITION_TEXT_NAMES.filter((n) => !PATHWAY_NAMES.includes(n)).flatMap(text);
    group.push(labelled('group exclusions (one per line)', field('textarea', c.text.exclusions.join('\n'), 'exclusions')));
    const path = PATHWAY_NAMES.flatMap(text);
    path.push(labelled('pathway exclusions (one per line)', field('textarea', c.text.pathwayExclusions.join('\n'), 'pathway-exclusions')));
    const list = el('ul');
    for (const key of c.pathways) { const li = el('li', `${key} `); li.append(button('Remove', 'unpick', key)); list.append(li); }
    const picked = new Set(c.pathways);
    select = mark(el('select'), 'pick');
    for (const a of available.filter((x) => !picked.has(x.key))) { const o = el('option', a.key); o.value = a.key; select.append(o); }
    area.replaceChildren(block('Group', group), block('Pathway', path), el('p', 'Source pathways'), list, labelled('add pathway', select), button('Add pathway', 'pick-add'));
  }

  const attr = (t, n) => (t && typeof t.getAttribute === 'function' ? t.getAttribute(n) : null);
  const send = (t) => {
    const kind = attr(t, 'data-edit'), name = attr(t, 'data-name');
    if (kind === 'text' && COMPOSITION_TEXT_NAMES.includes(name)) onEdit({ kind, name, value: t.value });
    else if (kind === 'exclusions' || kind === 'pathway-exclusions') onEdit({ kind, value: lines(t.value) });
    else if (kind === 'unpick' && t.tagName === 'BUTTON') onEdit({ kind, key: attr(t, 'data-id') });
    else if (kind === 'pick-add' && t.tagName === 'BUTTON' && select && select.value !== '') onEdit({ kind: 'pick', key: select.value });
  };
  root.addEventListener('change', (e) => { if (e.target.tagName !== 'BUTTON') send(e.target); });
  root.addEventListener('click', (e) => { if (e.target.tagName === 'BUTTON') send(e.target); });

  return { setComposition, showNote: (s) => { note.textContent = String(s); }, clear: () => { select = null; note.textContent = ''; area.replaceChildren(); } };
}
