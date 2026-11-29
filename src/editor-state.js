// EDITOR STATE (row F10): maps a view event to the form model, and opens a catalogue entry as a form. Pure: no DOM, clock,
// network, randomness or storage. Prototype. Synthetic data only. Not for clinical use.
import { setText, setField, addField, removeField, moveField, formFromElement } from './element-form.js';
import { artefactOf } from './catalogue.js';

const lines = (v) => Array.isArray(v) && v.every((s) => typeof s === 'string');

// -> { ok, form, redraw }. Text and field edits never redraw (a redraw on every change would drop focus).
export function applyEdit(form, edit) {
  const kind = edit?.kind;
  let r;
  if (kind === 'text') r = setText(form, edit.name, edit.value);
  else if (kind === 'field') r = setField(form, edit.index, edit.name, edit.value);
  else if (kind === 'exclusions') r = lines(edit.value) ? { ok: true, form: Object.freeze({ ...form, exclusions: Object.freeze([...edit.value]) }) } : { ok: false, form };
  else if (kind === 'add') r = addField(form);
  else if (kind === 'remove') r = removeField(form, edit.index);
  else if (kind === 'move') r = moveField(form, edit.index, edit.delta);
  else return { ok: false, form, redraw: false };
  return { ok: r.ok === true, form: r.form, redraw: r.ok === true && ['add', 'remove', 'move'].includes(kind) };
}

export function openFromCatalogue(catalogue, key) {
  if (!catalogue || typeof key !== 'string') return { ok: false };
  const a = artefactOf(catalogue, key);
  if (!a.ok) return { ok: false };
  const f = formFromElement(a.artefact);
  return f.ok ? { ok: true, form: f.form } : { ok: false };
}
