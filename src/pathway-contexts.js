// PATHWAY CONTEXTS (row F14a): grouping labels in the composer form, a report on the CCIS agreement rule (V5-047) and additive
// proposals. Pure: no clock, network, randomness, storage or DOM. Prototype. Synthetic data only. Not for clinical use.
// Contexts are labels for grouping, not a rule or a diagnosis. Proposals come only from tags already on element fields.
import { KNOWN_CONTEXTS } from '../vendor/ccis/ccis-validator-concept.js';
import { PATHWAY_FORM_REFUSALS } from './pathway-form.js';

const arr = (x) => (Array.isArray(x) ? x : []);
const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const copy = (x) => JSON.parse(JSON.stringify(x));
const freeze = (v) => { if (v !== null && typeof v === 'object') { Object.values(v).forEach(freeze); Object.freeze(v); } return v; };
const refuse = (form, i) => ({ ok: false, code: PATHWAY_FORM_REFUSALS[i].code, sentence: PATHWAY_FORM_REFUSALS[i].sentence, form });
const done = (form) => ({ ok: true, form: freeze(form) });
const sameList = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
const idOf = (a) => a?.manifest?.id;

// Sorted unique tags from the field `contexts` of a built element, including module fields (same reading as the validator).
export function elementTags(el) {
  const fields = [...arr(el?.fields), ...arr(el?.modules).flatMap((m) => (isObj(m) ? arr(m.fields) : []))];
  return [...new Set(fields.flatMap((f) => (isObj(f) ? arr(f.contexts) : [])).filter((t) => typeof t === 'string'))].sort();
}

export function addContext(form, tag) {
  if (!KNOWN_CONTEXTS.includes(tag)) return refuse(form, 6);
  if (form.contexts.some((c) => c.id === tag)) return refuse(form, 7);
  const c = copy(form);
  c.contexts.push({ id: tag, label: tag, elements: [] });
  return done(c);
}
export function setContextLabel(form, index, value) {
  if (!Number.isInteger(index) || index < 0 || index >= form.contexts.length || typeof value !== 'string') return refuse(form, 2);
  const c = copy(form);
  c.contexts[index].label = value;
  return done(c);
}
export function setContextElement(form, index, elementId, on) {
  if (!Number.isInteger(index) || index < 0 || index >= form.contexts.length || typeof on !== 'boolean') return refuse(form, 2);
  if (!form.elements.some((e) => e.id === elementId)) return refuse(form, 2);
  const c = copy(form), x = c.contexts[index];
  const has = new Set(x.elements);
  if (on) has.add(elementId); else has.delete(elementId);
  x.elements = form.elements.map((e) => e.id).filter((id) => has.has(id));
  return done(c);
}
export function removeContext(form, index) {
  if (!Number.isInteger(index) || index < 0 || index >= form.contexts.length) return refuse(form, 2);
  const c = copy(form);
  c.contexts.splice(index, 1);
  return done(c);
}

// One row per picked element. `agrees` is false only when both lists are non-empty and differ (the V5-047 rule).
export function contextReport(form, artefacts) {
  const byId = new Map(arr(artefacts).filter((a) => idOf(a)).map((a) => [idOf(a), a]));
  return freeze(form.elements.map(({ id }) => {
    const listedUnder = form.contexts.filter((c) => c.elements.includes(id)).map((c) => c.id).sort();
    const a = byId.get(id);
    if (!a) return { element: id, tags: null, listedUnder, agrees: null };
    const tags = elementTags(a);
    return { element: id, tags, listedUnder, agrees: !(tags.length > 0 && listedUnder.length > 0 && !sameList(tags, listedUnder)) };
  }));
}

// Additive only: adds a missing context and lists the element under it; never removes or renames.
export function proposeContexts(form, artefacts) {
  const byId = new Map(arr(artefacts).filter((a) => idOf(a)).map((a) => [idOf(a), a]));
  let c = copy(form);
  for (const { id } of form.elements) {
    const a = byId.get(id);
    if (!a) continue;
    for (const tag of elementTags(a)) {
      if (!KNOWN_CONTEXTS.includes(tag)) continue;
      if (!c.contexts.some((x) => x.id === tag)) c.contexts.push({ id: tag, label: tag, elements: [] });
      const x = c.contexts.find((y) => y.id === tag);
      if (!x.elements.includes(id)) x.elements = form.elements.map((e) => e.id).filter((e) => e === id || x.elements.includes(e));
    }
  }
  return freeze(c);
}
