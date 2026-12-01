// ANALYTICS ATTACH VIEW (row F21): attached analytics packages, an add control and the static compatibility report. Not wired (F22).
// Prototype. Synthetic data only. Not for clinical use.
//
// The view holds no form state and calls no model function: it renders the form, the available packages and the report it is given
// (F22 computes them with `attachReport`) and reports each change through `onEdit`. Text reaches the page only through textContent or
// a control's .value (vendored ccis-app-dom.js). One change and one click listener; no inline handlers. It never blocks or advises
// beyond its fixed sentences.
import { makeDom } from '../vendor/ccis/ccis-app-dom.js';
import { READ_ONLY } from './pathway-form-view.js';
import { REQUIREMENTS } from './analytics-attach.js';
import { plainErrorNode } from './plain-error-node.js';

export const STATIC_NOTE = 'Static check: the pieces fit, nothing more. It does not say a result is valid or may run.';
export const BLOCKS = 'Blocks the pathway.';
export const BLOCKED = 'A required package does not fit.';

export function mountAnalyticsAttach({ document, root, onEdit = () => {} }) {
  const { el } = makeDom(document);
  const area = el('div');
  area.setAttribute('data-where', 'analytics');
  root.append(area);
  let controls = [];

  const mark = (node, edit, a = {}) => {
    node.setAttribute('data-edit', edit);
    for (const [k, v] of Object.entries(a)) node.setAttribute(`data-${k}`, String(v));
    controls.push(node);
    return node;
  };
  const button = (title, edit, a) => { const b = mark(el('button', title), edit, a); b.type = 'button'; return b; };
  const requirementSelect = (edit, value, a) => {
    const s = mark(el('select'), edit, a);
    for (const r of REQUIREMENTS) { const o = el('option', r); o.value = r; s.append(o); }
    s.value = value;
    return s;
  };

  function setForm(form, { available = [], report = null } = {}) {
    controls = [];
    const kids = [];
    const attached = form.analytics ?? [];
    const rows = report?.ok === true ? report.packages : [];
    if (!form.editable) kids.push(el('p', READ_ONLY));
    if (attached.length === 0) kids.push(el('p', 'No analytics attached.', 'muted'));
    attached.forEach((a, i) => {
      const d = el('div');
      d.setAttribute('data-where', `analytics.${i}`);
      d.append(el('span', `${a.ref.id} ${a.ref.range ?? a.ref.version} `), requirementSelect('requirement', a.requirement, { id: a.ref.id }), button('Detach', 'detach', { id: a.ref.id }));
      const r = rows.find((x) => x.id === a.ref.id);
      if (r) {
        d.append(el('p', r.outcomeLabel, 'muted'), ...r.needed.map((n) => el('p', n, 'muted')));
        if (r.blocks) d.append(el('p', BLOCKS, 'error'));
      }
      kids.push(d);
    });
    const used = new Set(attached.map((a) => a.ref.id));
    const pick = mark(el('select'), 'pick');
    for (const p of available.filter((x) => !used.has(x.id))) { const o = el('option', `${p.id} ${p.version}`); o.value = p.id; pick.append(o); }
    kids.push(el('label', 'add package: '), pick, requirementSelect('new-requirement', 'optional'), button('Attach', 'attach'));
    kids.push(el('p', STATIC_NOTE, 'muted'));
    if (report?.ok === false) report.errors.forEach((e) => kids.push(plainErrorNode(el, e)));
    else if (report) {
      kids.push(el('p', `Pathway: ${report.pathway.outcomeLabel}`), el('p', 'Data readiness: Not assessed'));
      if (report.blocked) kids.push(el('p', BLOCKED, 'error'));
    }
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

  const find = (edit) => controls.find((c) => c.getAttribute('data-edit') === edit);
  root.addEventListener('change', (e) => {
    const t = e.target;
    if (t.getAttribute('data-edit') === 'requirement') onEdit({ kind: 'requirement', id: t.getAttribute('data-id'), requirement: t.value });
  });
  root.addEventListener('click', (e) => {
    const t = e.target;
    if (t.tagName !== 'BUTTON') return;
    const kind = t.getAttribute('data-edit');
    if (kind === 'detach') onEdit({ kind, id: t.getAttribute('data-id') });
    else if (kind === 'attach') {
      const p = find('pick');
      if (p && p.value !== '') onEdit({ kind, id: p.value, requirement: find('new-requirement').value });
    }
  });

  return { setForm, showErrors, clear: () => { controls = []; area.replaceChildren(); } };
}
