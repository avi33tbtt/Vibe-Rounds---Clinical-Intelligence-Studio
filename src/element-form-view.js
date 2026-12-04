// ELEMENT EDITOR VIEW (row F9): draws an element form and reports edits. Not wired into index.html (F10 does that).
// Prototype. Synthetic data only. Not for clinical use.
//
// The view holds no form state and calls no model function: it renders the form it is given and reports each change through
// `onEdit`; F10 applies it and calls `setForm` again. Text reaches the page only through textContent or a control's .value
// (vendored ccis-app-dom.js). One change and one click listener, added with addEventListener; no inline handlers.
import { makeDom } from '../vendor/ccis/ccis-app-dom.js';
import { FIELD_TYPES, EPISTEMIC_STATES, SOURCE_CLASSES, TIME_SEMANTICS } from '../vendor/ccis/ccis-sdk-element.js';
import { TEXT_NAMES, FIELD_NAMES } from './element-form.js';
import { helpFor } from './field-help.js';
import { plainErrorNode } from './plain-error-node.js';

export const READ_ONLY = 'Only a draft can be edited.';
export const KEPT_NOTE = 'Also holds members this form does not edit.';
const LONG = ['purpose', 'setting', 'population', 'rationale', 'basis'];
export const HELP_TITLE = 'What is this?';
export const ABOUT = Object.freeze(['id', 'name', 'version', 'publisherName']);
export const GROUP_TITLES = Object.freeze({ about: 'What it is called', purpose: 'What it is for', exclusions: 'When it does not apply', questions: 'Questions' });
const SETS = { epistemic: EPISTEMIC_STATES, sourceClasses: SOURCE_CLASSES };
const lines = (v) => String(v).split('\n').filter((l) => l.trim() !== '');

export function mountElementEditor({ document, root, onEdit = () => {} }) {
  const { el, text } = makeDom(document);
  const area = el('div');
  const results = el('div');
  results.setAttribute('aria-live', 'polite');
  root.append(area, results);
  let controls = [];

  const mark = (node, edit, name, index, where) => {
    node.setAttribute('data-edit', edit);
    if (name !== undefined) node.setAttribute('data-name', name);
    if (index !== undefined) node.setAttribute('data-index', String(index));
    if (where !== undefined) node.setAttribute('data-where', where);
    controls.push(node);
    return node;
  };
  const labelled = (title, node) => { const l = el('label', `${title}: `); l.append(node); return l; };
  const input = (value, edit, name, index, where) => { const i = mark(el('input'), edit, name, index, where); i.type = 'text'; i.value = String(value); return i; };
  const area_ = (value, edit, name, index, where) => { const t = mark(el('textarea'), edit, name, index, where); t.value = String(value); return t; };
  const select = (options, value, edit, name, index, where) => {
    const s = mark(el('select'), edit, name, index, where);
    for (const o of options) { const op = el('option', o === '' ? '(none)' : o); op.value = o; s.append(op); }
    s.value = value;
    return s;
  };
  const checks = (set, chosen, name, index, where) => {
    const box = el('div');
    for (const o of set) {
      const c = mark(el('input'), 'field', name, index, where);
      c.type = 'checkbox';
      c.value = o;
      c.checked = chosen.includes(o);
      const l = el('label');
      l.append(c, text(` ${o} `));
      box.append(l);
    }
    return box;
  };
  const button = (title, edit, index, delta) => {
    const b = mark(el('button', title), edit, undefined, index);
    b.type = 'button';
    if (delta !== undefined) b.setAttribute('data-delta', String(delta));
    return b;
  };

  function setForm(form) {
    controls = [];
    const kids = [];
    if (!form.editable) kids.push(el('p', READ_ONLY));
    // Row U3.4b2: the boxes sit in named groups (a heading plus role="group"). Names, data- attributes and tab order are unchanged.
    // Row U3.4b3: a closed "What is this?" section (plain details, no script) listing the help sentence of each box. Not a form control.
    const help = (pairs) => {
      const d = el('details', undefined, 'help');
      const list = el('ul');
      for (const [where, name] of pairs) { const h = helpFor(where, name); if (h) { const li = el('li'); li.append(el('strong', `${h.name}: `), text(h.sentence)); list.append(li); } }
      d.append(el('summary', HELP_TITLE), list);
      return d;
    };
    const group = (id, title, ...nodes) => {
      const g = el('div', undefined, 'card');
      g.setAttribute('role', 'group');
      g.setAttribute('aria-labelledby', `ef-${id}`);
      const h = el('h3', title);
      h.id = `ef-${id}`;
      g.append(h, ...nodes.filter((n) => n.nodeType === 1 && n.classList.contains('help')), ...nodes.filter((n) => !(n.nodeType === 1 && n.classList.contains('help'))));
      return g;
    };
    const textBox = (n) => [labelled(n, (LONG.includes(n) ? area_ : input)(form.text[n], 'text', n, undefined, `text.${n}`)), el('br')];
    kids.push(
      group('about', GROUP_TITLES.about, help(TEXT_NAMES.filter((n) => ABOUT.includes(n)).map((n) => ['text', n])), ...TEXT_NAMES.filter((n) => ABOUT.includes(n)).flatMap(textBox)),
      group('purpose', GROUP_TITLES.purpose, help(TEXT_NAMES.filter((n) => !ABOUT.includes(n)).map((n) => ['text', n])), ...TEXT_NAMES.filter((n) => !ABOUT.includes(n)).flatMap(textBox)),
      group('exclusions', GROUP_TITLES.exclusions, help([['exclusions']]), labelled('exclusions (one per line)', area_(form.exclusions.join('\n'), 'exclusions', undefined, undefined, 'exclusions'))),
      el('h3', GROUP_TITLES.questions),
      help(FIELD_NAMES.map((n) => ['field', n])),
    );
    form.fields.forEach((f, i) => {
      const w = (n) => `fields.${i}.${n}`;
      const d = el('details');
      d.setAttribute('data-where', `fields.${i}`);
      d.open = true;
      d.append(el('summary', `Field ${i + 1}: ${f.key === '' ? '(no key)' : f.key}`));
      d.append(
        labelled('key', input(f.key, 'field', 'key', i, w('key'))), labelled('label', input(f.label, 'field', 'label', i, w('label'))),
        labelled('type', select(FIELD_TYPES, f.type, 'field', 'type', i, w('type'))),
        labelled('min', input(f.min, 'field', 'min', i, w('min'))), labelled('max', input(f.max, 'field', 'max', i, w('max'))),
        el('p', 'epistemic states'), checks(SETS.epistemic, f.epistemic, 'epistemic', i, w('epistemic')),
        el('p', 'source classes'), checks(SETS.sourceClasses, f.sourceClasses, 'sourceClasses', i, w('sourceClasses')),
        labelled('units (one per line)', area_((f.units ?? []).join('\n'), 'field', 'units', i, w('units'))),
        labelled('decimals', input(f.decimals, 'field', 'decimals', i, w('decimals'))),
        labelled('time semantics', select(['', ...TIME_SEMANTICS], f.timeSemantics, 'field', 'timeSemantics', i, w('timeSemantics'))),
        labelled('constraints (one per line)', area_((f.constraints ?? []).join('\n'), 'field', 'constraints', i, w('constraints'))),
        button('Move up', 'move', i, -1), button('Move down', 'move', i, 1), button('Remove', 'remove', i),
      );
      if (Object.keys(f.kept).length > 0) d.append(el('p', KEPT_NOTE, 'muted'));
      kids.push(d);
    });
    kids.push(button('Add field', 'add'), text(' '), button('Check and build', 'build'));
    area.replaceChildren(...kids);
    if (!form.editable) for (const c of controls) c.disabled = true;
    results.replaceChildren();
  }

  function showResult(result) {
    for (const c of area.querySelectorAll('[aria-invalid]')) c.removeAttribute('aria-invalid');
    if (result.ok) {
      const m = result.artefact.manifest;
      results.replaceChildren(el('p', `Built a question set (${m.id}@${m.version}). It has not been checked against the CCIS layers yet.`));
      return;
    }
    const box = el('div');
    box.setAttribute('role', 'alert');
    const list = el('ul');
    box.append(el('strong', 'The form could not be built.'), list);
    for (const e of result.errors) {
      { const li = el('li'); li.append(plainErrorNode(el, e)); list.append(li); }
      for (const c of area.querySelectorAll('[data-where]')) if (c.getAttribute('data-where') === e.where) c.setAttribute('aria-invalid', 'true');
    }
    results.replaceChildren(box);
  }

  const attr = (t, n) => (t && typeof t.getAttribute === 'function' ? t.getAttribute(n) : null);
  const send = (t) => {
    const kind = attr(t, 'data-edit');
    const name = attr(t, 'data-name');
    const index = Number(attr(t, 'data-index'));
    if (kind === 'text' && TEXT_NAMES.includes(name)) onEdit({ kind, name, value: t.value });
    else if (kind === 'exclusions') onEdit({ kind, value: lines(t.value) });
    else if (kind === 'field' && FIELD_NAMES.includes(name) && Number.isInteger(index)) {
      let value = t.value;
      if (name in SETS) value = controls.filter((c) => attr(c, 'data-name') === name && attr(c, 'data-index') === String(index) && c.checked).map((c) => c.value);
      else if (name === 'units' || name === 'constraints') value = lines(t.value).length ? lines(t.value) : null;
      onEdit({ kind, index, name, value });
    } else if ((kind === 'remove' || kind === 'move') && t.tagName === 'BUTTON' && Number.isInteger(index)) {
      onEdit(kind === 'remove' ? { kind, index } : { kind, index, delta: Number(attr(t, 'data-delta')) });
    } else if ((kind === 'add' || kind === 'build') && t.tagName === 'BUTTON') onEdit({ kind });
  };
  root.addEventListener('change', (e) => { if (e.target.tagName !== 'BUTTON') send(e.target); });
  root.addEventListener('click', (e) => { if (e.target.tagName === 'BUTTON') send(e.target); });

  return { setForm, showResult, clear: () => { controls = []; area.replaceChildren(); results.replaceChildren(); } };
}
