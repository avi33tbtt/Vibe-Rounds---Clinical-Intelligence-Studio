// FIELD CONCEPTS (row F11b): picks a `local` concept for one field of the element being edited. DOM wiring over the F11 picker.
// Prototype. Synthetic data only. Not for clinical use. Text only through textContent; nothing stored, no network.
import { conceptText, packageLabels } from './concept-label.js';
import { makeDom } from '../vendor/ccis/ccis-app-dom.js';
import { mountConceptPicker, setConcept, conceptOf } from './concept-picker.js';

export const NO_FORM = 'Start or open a question set first.';

export function mountFieldConcepts({ document, root, getForm, onChange, say }) {
  const { el, text } = makeDom(document);
  const fieldSel = el('select');
  fieldSel.setAttribute('aria-label', 'Field for the clinical item');
  const area = el('div');
  root.append(el('span', 'Field for the clinical item: '), fieldSel, text(' '), area);
  const index = () => Number(fieldSel.value) || 0;
  let picker = null;
  const refresh = () => {
    const form = getForm();
    const keep = Number(fieldSel.value) || 0;
    const rows = (form?.fields ?? []).map((f, i) => { const o = el('option', `Field ${i + 1}: ${f.key === '' ? '(no key)' : f.key}`); o.value = String(i); return o; });
    fieldSel.replaceChildren(...rows);
    fieldSel.value = String(keep < rows.length ? keep : 0);
    picker.setSelected(form ? conceptOf(form, index()) : '');
  };
  picker = mountConceptPicker({
    document,
    root: area,
    onState: () => refresh(),
    onPick: (key) => {
      const form = getForm();
      if (!form) { say(NO_FORM); refresh(); return; }
      const r = setConcept(form, index(), key, picker.package());
      if (!r.ok) { say(r.sentence); refresh(); return; }
      onChange(r.form);
      say(key === '' ? `Cleared the clinical item of field ${index() + 1}.` : `Set clinical item ${conceptText(packageLabels(picker.package()), key)} on field ${index() + 1}.`);
    },
  });
  fieldSel.addEventListener('change', refresh);
  refresh();
  return { refresh, package: () => picker.package() };
}
