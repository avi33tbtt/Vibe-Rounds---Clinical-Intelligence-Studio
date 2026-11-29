// PATHWAY SECTIONS (row F14b): add, rename, remove and move sections and items in the composer form. Pure: no clock, network,
// randomness, storage or DOM. Layout only. Prototype. Synthetic data only. Not for clinical use.
// Ids and labels are untrusted text: refusals use fixed sentences and never quote a value. Element items leave only through removeElement.
import { SECTION_NAMES } from '../vendor/ccis/ccis-validator-entryform.js';
import { PATHWAY_FORM_REFUSALS } from './pathway-form.js';

const copy = (x) => JSON.parse(JSON.stringify(x));
const freeze = (v) => { if (v !== null && typeof v === 'object') { Object.values(v).forEach(freeze); Object.freeze(v); } return v; };
const refuse = (form, i) => ({ ok: false, code: PATHWAY_FORM_REFUSALS[i].code, sentence: PATHWAY_FORM_REFUSALS[i].sentence, form });
const done = (form) => ({ ok: true, form: freeze(form) });
const idx = (list, i) => Number.isInteger(i) && i >= 0 && i < list.length;
const text = (v) => typeof v === 'string' && v.length > 0;
const at = (form, p) => p !== null && typeof p === 'object' && idx(form.sections, p.section) && idx(form.sections[p.section].items, p.item);

export function addSection(form, id, label) {
  if (!text(id) || !text(label)) return refuse(form, 2);
  if (form.sections.some((s) => s.id === id)) return refuse(form, 8);
  const c = copy(form);
  c.sections.push({ id, label, items: [] });
  return done(c);
}
export function renameSection(form, index, label) {
  if (!idx(form.sections, index) || !text(label)) return refuse(form, 2);
  const c = copy(form);
  c.sections[index].label = label;
  return done(c);
}
// Its items move to the end of the previous section (the next one if it was first); none are lost.
export function removeSection(form, index) {
  if (!idx(form.sections, index) || form.sections.length < 2) return refuse(form, 2);
  const c = copy(form), [gone] = c.sections.splice(index, 1);
  c.sections[index === 0 ? 0 : index - 1].items[index === 0 ? 'unshift' : 'push'](...gone.items);
  return done(c);
}
export function moveSection(form, index, by) {
  const to = index + by;
  if (!idx(form.sections, index) || !Number.isInteger(by) || !idx(form.sections, to)) return refuse(form, 2);
  const c = copy(form), [s] = c.sections.splice(index, 1);
  c.sections.splice(to, 0, s);
  return done(c);
}
// `from` is { section, item }; `to` is { section, item } where item is the position in the target list after the item has left (0 to length).
export function moveItem(form, from, to) {
  if (!at(form, from) || to === null || typeof to !== 'object' || !idx(form.sections, to.section)) return refuse(form, 2);
  const c = copy(form), [it] = c.sections[from.section].items.splice(from.item, 1), list = c.sections[to.section].items;
  if (!Number.isInteger(to.item) || to.item < 0 || to.item > list.length) return refuse(form, 2);
  list.splice(to.item, 0, it);
  return done(c);
}
export function addSectionItem(form, index, name) {
  if (!idx(form.sections, index)) return refuse(form, 2);
  if (!SECTION_NAMES.includes(name)) return refuse(form, 4);
  const c = copy(form);
  c.sections[index].items.push({ kind: 'section', section: name });
  return done(c);
}
export function removeSectionItem(form, p) {
  if (!at(form, p) || form.sections[p.section].items[p.item].kind !== 'section') return refuse(form, 2);
  const c = copy(form);
  c.sections[p.section].items.splice(p.item, 1);
  return done(c);
}
