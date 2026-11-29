// PATHWAY COMPOSER MODEL (row F14): form state to a pathway through the vendored SDK, and back. Pure: no clock, network,
// randomness, storage or DOM. Prototype. Synthetic data only. Not for clinical use.
//
// Composition is by reference: the pathway holds element ids and pinned version (a bare version is an exact range)s, never copies of an element (rule 5).
// `kept` and the item objects hold every member the form does not edit, copied untouched. Errors carry the SDK's fixed
// sentence and a place in the form; they never quote a value (values are untrusted). Contexts are edited in `pathway-contexts.js` (F14a).
import { pathway } from '../vendor/ccis/ccis-sdk-pathway.js';
import { SDK_REFUSALS, SdkError } from '../vendor/ccis/ccis-sdk.js';
import { STANDARD_VERSION } from '../vendor/ccis/ccis-validation-record.js';

export const PATHWAY_FORM_REFUSALS = Object.freeze([
  { code: 'P-001', sentence: 'This is not a pathway the composer can open.' },
  { code: 'P-002', sentence: 'Only a draft can be edited.' },
  { code: 'P-003', sentence: 'That name or position is not part of the form.' },
  { code: 'P-004', sentence: 'That element is already in the pathway.' },
  { code: 'P-005', sentence: 'That is not a known section name.' },
  { code: 'P-006', sentence: 'That is not a contextual element the composer can use.' },
  { code: 'P-007', sentence: 'That is not a known context tag.' },
  { code: 'P-008', sentence: 'That context is already in the pathway.' },
  { code: 'P-009', sentence: 'That section is already in the pathway.' },
  { code: 'P-010', sentence: 'That analytics package is already attached.' },
  { code: 'P-011', sentence: 'That is not an analytics package.' },
]);
export const PATHWAY_TEXT_NAMES = Object.freeze(['id', 'name', 'version', 'publisherName', 'scope', 'intendedUse']);
export const PLACEHOLDER_STAGE = Object.freeze({ id: 'entry', label: 'Entry', kind: 'report', entry: Object.freeze(['Pathway started.']), exit: Object.freeze(['Pathway ended.']) });

const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const copy = (x) => JSON.parse(JSON.stringify(x));
const omit = (o, keys) => Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k)));
const freeze = (v) => { if (v !== null && typeof v === 'object') { Object.values(v).forEach(freeze); Object.freeze(v); } return v; };
const strings = (a) => Array.isArray(a) && a.every((s) => typeof s === 'string');
const refuse = (form, i) => ({ ok: false, code: PATHWAY_FORM_REFUSALS[i].code, sentence: PATHWAY_FORM_REFUSALS[i].sentence, form });
const done = (form) => ({ ok: true, form: freeze(form) });
const inList = (list, i) => Number.isInteger(i) && i >= 0 && i < list.length;

export function newPathwayForm() {
  return freeze({
    editable: true,
    text: Object.fromEntries(PATHWAY_TEXT_NAMES.map((n) => [n, ''])),
    exclusions: [],
    elements: [],
    contexts: [],
    analytics: [],
    sections: [],
    stages: [copy(PLACEHOLDER_STAGE)],
    kept: { root: {}, manifest: { type: 'pathway', status: 'draft', standard: { version: STANDARD_VERSION } }, publisher: {} },
  });
}

export function formFromPathway(a) {
  if (!isObj(a) || !isObj(a.manifest) || a.manifest.type !== 'pathway' || !isObj(a.manifest.publisher) || !Array.isArray(a.elements) || !Array.isArray(a.stages)) return { ok: false, code: 'P-001', sentence: PATHWAY_FORM_REFUSALS[0].sentence };
  const x = copy(a), m = x.manifest;
  return {
    ok: true,
    form: freeze({
      editable: m.status === 'draft',
      text: { id: m.id, name: m.name, version: m.version, publisherName: m.publisher.name, scope: x.scope, intendedUse: x.intendedUse },
      exclusions: x.exclusions ?? [],
      elements: x.elements.map((r) => ({ id: r.id, range: r.range, kept: omit(r, ['type', 'id', 'range']) })),
      contexts: x.contexts ?? [],
      analytics: (x.analytics ?? []).map((a) => ({ ref: a.ref, requirement: a.requirement, kept: omit(a, ['ref', 'requirement']) })),
      sections: x.entryForm?.sections ?? [],
      stages: x.stages,
      kept: { root: omit(x, ['manifest', 'scope', 'intendedUse', 'exclusions', 'elements', 'stages', 'entryForm', 'contexts', 'analytics']), manifest: omit(m, ['id', 'name', 'version', 'publisher']), publisher: omit(m.publisher, ['name']) },
    }),
  };
}

const TEXT_AT = { 'manifest.id': 'id', 'manifest.name': 'name', 'manifest.version': 'version', 'manifest.publisher.name': 'publisherName', scope: 'scope', intendedUse: 'intendedUse' };
function whereOf(path) {
  if (TEXT_AT[path]) return `text.${TEXT_AT[path]}`;
  const e = /^elements\.(\d+)/.exec(path);
  if (e) return `elements.${e[1]}`;
  const s = /^entryForm\.sections\.(\d+)/.exec(path);
  if (s) return `sections.${s[1]}`;
  return path === '' ? 'form' : path.split('.')[0];
}

export function pathwayFromForm(form) {
  if (!form || form.editable !== true) return { ok: false, errors: [{ code: 'P-002', where: 'form', sentence: PATHWAY_FORM_REFUSALS[1].sentence }] };
  const t = form.text, k = form.kept;
  const spec = {
    ...copy(k.root),
    manifest: { ...copy(k.manifest), id: t.id, name: t.name, version: t.version, publisher: { ...copy(k.publisher), name: t.publisherName } },
    scope: t.scope,
    intendedUse: t.intendedUse,
    exclusions: copy(form.exclusions),
    elements: form.elements.map((e) => ({ ...copy(e.kept), type: 'contextual-element', id: e.id, range: e.range })),
    stages: copy(form.stages),
  };
  if (form.contexts.length > 0) spec.contexts = copy(form.contexts);
  if ((form.analytics ?? []).length > 0) spec.analytics = form.analytics.map((a) => ({ ...copy(a.kept), ref: copy(a.ref), requirement: a.requirement }));
  const filled = form.sections.filter((s) => s.items.length > 0); // the SDK refuses an empty section (ED-165)
  if (filled.length > 0) spec.entryForm = { sections: copy(filled) };
  try {
    return { ok: true, artefact: pathway(spec) };
  } catch (e) {
    const code = e instanceof SdkError ? e.code : 'S-003';
    const sentence = SDK_REFUSALS.find((r) => r.code === code)?.sentence ?? SDK_REFUSALS[2].sentence;
    return { ok: false, errors: [{ code, where: e instanceof SdkError ? whereOf(e.path) : 'form', sentence }] };
  }
}

export function setText(form, name, value) {
  if (!PATHWAY_TEXT_NAMES.includes(name) || typeof value !== 'string') return refuse(form, 2);
  return done({ ...copy(form), text: { ...form.text, [name]: value } });
}
export function setExclusions(form, list) {
  return strings(list) ? done({ ...copy(form), exclusions: list }) : refuse(form, 2);
}

// `element` is a built contextual element. One entry per element id; the element item goes to the last section ("main" if none).
export function pickElement(form, element) {
  const m = element?.manifest;
  if (!isObj(m) || m.type !== 'contextual-element' || typeof m.id !== 'string' || typeof m.version !== 'string') return refuse(form, 5);
  if (form.elements.some((e) => e.id === m.id)) return refuse(form, 3);
  const c = copy(form);
  c.elements.push({ id: m.id, range: m.version, kept: {} });
  if (c.sections.length === 0) c.sections.push({ id: 'main', label: 'Main', items: [] });
  c.sections[c.sections.length - 1].items.push({ kind: 'element', element: m.id });
  return done(c);
}
export function removeElement(form, id) {
  if (!form.elements.some((e) => e.id === id)) return refuse(form, 2);
  const c = copy(form);
  c.elements = c.elements.filter((e) => e.id !== id);
  for (const s of c.sections) s.items = s.items.filter((it) => !(it.kind === 'element' && it.element === id));
  for (const x of c.contexts) x.elements = x.elements.filter((e) => e !== id);
  c.contexts = c.contexts.filter((x) => x.elements.length > 0);
  return done(c);
}
