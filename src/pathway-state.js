// PATHWAY EDIT STATE (row F16a): maps a composer view event to the form model, picks the latest element per id and opens a
// catalogue entry as a pathway form. Pure: no DOM, clock, network, randomness or storage. Prototype. Synthetic data only. Not for clinical use.
// Text edits never redraw (a redraw on every keystroke would drop focus). Refusals keep the model's code and fixed sentence, never a value.
import { setText, setExclusions, pickElement, removeElement, formFromPathway, PATHWAY_FORM_REFUSALS } from './pathway-form.js';
import { addSection, renameSection, removeSection, moveSection, moveItem, addSectionItem, removeSectionItem } from './pathway-sections.js';
import { addContext, setContextLabel, setContextElement, removeContext, proposeContexts } from './pathway-contexts.js';
import { attachAnalytics, setRequirement, detachAnalytics } from './analytics-attach.js';
import { artefactOf } from './catalogue.js';

const NO_REDRAW = ['text', 'exclusions', 'rename-section', 'context-label'];
const freeze = (v) => { if (v !== null && typeof v === 'object') { Object.values(v).forEach(freeze); Object.freeze(v); } return v; };
const verOf = (a) => String(a?.manifest?.version ?? '');
const idOf = (a) => a?.manifest?.id;

// Dotted versions compare part by part; two numbers compare as numbers, anything else as text.
function compareVersions(a, b) {
  const x = a.split('.'), y = b.split('.');
  for (let i = 0; i < Math.max(x.length, y.length); i += 1) {
    const p = x[i] ?? '0', q = y[i] ?? '0';
    if (p === q) continue;
    if (/^\d+$/.test(p) && /^\d+$/.test(q)) return Number(p) < Number(q) ? -1 : 1;
    return p < q ? -1 : 1;
  }
  return 0;
}

export function latestElements(elements) {
  const best = new Map();
  for (const a of Array.isArray(elements) ? elements : []) {
    if (typeof idOf(a) !== 'string') continue;
    const old = best.get(idOf(a));
    if (!old || compareVersions(verOf(a), verOf(old)) >= 0) best.set(idOf(a), a);
  }
  return [...best.values()];
}
export function availableFor(form, elements) {
  return freeze(latestElements(elements).map((a) => ({ id: idOf(a), version: verOf(a) })).sort((p, q) => (p.id < q.id ? -1 : p.id > q.id ? 1 : 0)));
}

// -> { ok, form, redraw, code?, sentence? }
export function applyPathwayEdit(form, edit, elements, packages = []) {
  const k = edit?.kind;
  let r;
  if (k === 'text') r = setText(form, edit.name, edit.value);
  else if (k === 'exclusions') r = setExclusions(form, edit.value);
  else if (k === 'add-element') {
    const a = latestElements(elements).find((x) => idOf(x) === edit.id);
    r = a ? pickElement(form, a) : { ok: false, code: 'P-003', sentence: PATHWAY_FORM_REFUSALS[2].sentence, form };
  } else if (k === 'remove-element') r = removeElement(form, edit.id);
  else if (k === 'rename-section') r = renameSection(form, edit.index, edit.value);
  else if (k === 'move-section') r = moveSection(form, edit.index, edit.delta);
  else if (k === 'remove-section') r = removeSection(form, edit.index);
  else if (k === 'move-item') r = moveItem(form, edit.from, edit.to);
  else if (k === 'add-section-item') r = addSectionItem(form, edit.index, edit.name);
  else if (k === 'remove-section-item') r = removeSectionItem(form, edit.at);
  else if (k === 'add-section') r = addSection(form, edit.id, edit.label);
  else if (k === 'context-label') r = setContextLabel(form, edit.index, edit.value);
  else if (k === 'context-element') r = setContextElement(form, edit.index, edit.id, edit.on);
  else if (k === 'remove-context') r = removeContext(form, edit.index);
  else if (k === 'add-context') r = addContext(form, edit.tag);
  else if (k === 'attach') {
    const a = latestElements(packages).find((x) => idOf(x) === edit.id);
    r = a ? attachAnalytics(form, a, edit.requirement) : { ok: false, code: 'P-011', sentence: PATHWAY_FORM_REFUSALS.find((x) => x.code === 'P-011').sentence, form };
  } else if (k === 'requirement') r = setRequirement(form, edit.id, edit.requirement);
  else if (k === 'detach') r = detachAnalytics(form, edit.id);
  else if (k === 'propose') r = { ok: true, form: proposeContexts(form, latestElements(elements)) };
  else return { ok: false, form, redraw: false };
  if (r.ok !== true) return { ok: false, form, redraw: false, code: r.code, sentence: r.sentence };
  return { ok: true, form: r.form, redraw: !NO_REDRAW.includes(k) };
}

export function openPathwayFromCatalogue(catalogue, key) {
  if (!catalogue || typeof key !== 'string') return { ok: false };
  const a = artefactOf(catalogue, key);
  if (!a.ok) return { ok: false };
  const f = formFromPathway(a.artefact);
  return f.ok ? { ok: true, form: f.form } : { ok: false };
}
