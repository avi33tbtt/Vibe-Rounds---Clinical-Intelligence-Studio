// RULE PACK FORM MODEL, basics (row F23): form state to a rule pack through the vendored SDK, and back. Pure: no clock, network,
// randomness, storage or DOM. Prototype. Synthetic data only. Not for clinical use.
//
// Data-quality packs only (ED-6): `class` is written as `data-quality`, and a pack of another class is refused. A parameter is
// declared, never valued, and is always disabled by default (rule 3). Rules, tests and governance are copied through untouched
// (F23a and F23b edit them). `kept` holds every member the form does not edit. Errors carry the SDK's fixed sentence and a place
// in the form; they never quote a value (values are untrusted, rule 9).
import { rulePack } from '../vendor/ccis/ccis-sdk-rules.js';
import { SDK_REFUSALS, SdkError } from '../vendor/ccis/ccis-sdk.js';
import { STANDARD_VERSION } from '../vendor/ccis/ccis-validation-record.js';

export const RULE_FORM_REFUSALS = Object.freeze([
  { code: 'R-001', sentence: 'This is not a set of record checks the form can open.' },
  { code: 'R-002', sentence: 'Only data-quality record checks can be edited here.' },
  { code: 'R-003', sentence: 'That name or position is not part of the form.' },
  { code: 'R-004', sentence: 'That is not a pathway, or it is already in the scope.' },
  { code: 'R-005', sentence: 'A rule reads that input, so it cannot be removed or renamed.' },
  { code: 'R-006', sentence: 'A rule or a test uses that parameter, so it cannot be removed or renamed.' },
  { code: 'R-007', sentence: 'Only a draft can be edited.' },
  { code: 'R-008', sentence: 'That rule is not one the form can edit.' },
  { code: 'R-009', sentence: 'A test names that rule, so it cannot be removed or renamed.' },
  { code: 'R-010', sentence: 'That input is not declared.' },
  { code: 'R-011', sentence: 'A pack holds at most 20 rules.' },
]);
export const RULE_TEXT_NAMES = Object.freeze(['id', 'name', 'version', 'publisherName', 'sourceNote', 'origin', 'basis']);
export const INPUT_NAMES = Object.freeze(['id', 'concept', 'element', 'read']);
export const PARAMETER_NAMES = Object.freeze(['id', 'label', 'kind', 'units', 'suppliedBy']);

const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const copy = (x) => JSON.parse(JSON.stringify(x));
const omit = (o, keys) => Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k)));
const freeze = (v) => { if (v !== null && typeof v === 'object') { Object.values(v).forEach(freeze); Object.freeze(v); } return v; };
const refuse = (form, i) => ({ ok: false, code: RULE_FORM_REFUSALS[i].code, sentence: RULE_FORM_REFUSALS[i].sentence, form });
const done = (form) => ({ ok: true, form: freeze(form) });
const inList = (list, i) => Number.isInteger(i) && i >= 0 && i < list.length;
const strings = (a) => Array.isArray(a) && a.every((s) => typeof s === 'string');
// True when an expression tree (or any member of it) holds { ref, id }.
const reads = (node, ref, id) => (Array.isArray(node) ? node.some((n) => reads(n, ref, id))
  : isObj(node) ? (node.ref === ref && node.id === id) || Object.values(node).some((n) => reads(n, ref, id)) : false);

export function newRuleForm() {
  return freeze({
    editable: true,
    text: Object.fromEntries(RULE_TEXT_NAMES.map((n) => [n, ''])),
    scope: [], inputs: [], parameters: [], rules: [], tests: [], governance: null,
    kept: { root: {}, manifest: { type: 'rule-pack', status: 'draft', standard: { version: STANDARD_VERSION } }, publisher: {}, scope: {}, provenance: {} },
  });
}

export function formFromRulePack(a) {
  const bad = (i) => ({ ok: false, code: RULE_FORM_REFUSALS[i].code, sentence: RULE_FORM_REFUSALS[i].sentence });
  if (!isObj(a) || !isObj(a.manifest) || a.manifest.type !== 'rule-pack' || !isObj(a.manifest.publisher) || !isObj(a.scope) || !Array.isArray(a.scope.pathways)
    || !isObj(a.provenance) || !['inputs', 'parameters', 'rules', 'tests'].every((k) => Array.isArray(a[k]))) return bad(0);
  if (a.class !== 'data-quality') return bad(1);
  const x = copy(a), m = x.manifest;
  return {
    ok: true,
    form: freeze({
      editable: m.status === 'draft',
      text: { id: m.id, name: m.name, version: m.version, publisherName: m.publisher.name, sourceNote: x.sourceNote, origin: x.provenance.origin, basis: x.provenance.basis },
      scope: x.scope.pathways.map((r) => omit(r, ['type'])),
      inputs: x.inputs, parameters: x.parameters.map((p) => omit(p, ['enabledByDefault'])), rules: x.rules, tests: x.tests, governance: x.governance ?? null,
      kept: {
        root: omit(x, ['manifest', 'class', 'scope', 'inputs', 'parameters', 'rules', 'tests', 'provenance', 'sourceNote', 'governance']),
        manifest: omit(m, ['id', 'name', 'version', 'publisher']), publisher: omit(m.publisher, ['name']),
        scope: omit(x.scope, ['pathways']), provenance: omit(x.provenance, ['origin', 'basis']),
      },
    }),
  };
}

const TEXT_AT = { 'manifest.id': 'id', 'manifest.name': 'name', 'manifest.version': 'version', 'manifest.publisher.name': 'publisherName', sourceNote: 'sourceNote', 'provenance.origin': 'origin', 'provenance.basis': 'basis' };
function whereOf(path) {
  if (TEXT_AT[path]) return `text.${TEXT_AT[path]}`;
  const s = /^scope\.pathways\.(\d+)/.exec(path);
  if (s) return `scope.${s[1]}`;
  const l = /^(inputs|parameters|rules|tests)\.(\d+)/.exec(path);
  if (l) return `${l[1]}.${l[2]}`;
  return path === '' ? 'form' : path.split('.')[0];
}

export function rulePackFromForm(form) {
  if (!form || form.editable !== true) return { ok: false, errors: [{ code: 'R-007', where: 'form', sentence: RULE_FORM_REFUSALS[6].sentence }] };
  const t = form.text, k = form.kept;
  const spec = {
    ...copy(k.root),
    manifest: { ...copy(k.manifest), id: t.id, name: t.name, version: t.version, publisher: { ...copy(k.publisher), name: t.publisherName } },
    class: 'data-quality',
    scope: { ...copy(k.scope), pathways: form.scope.map((r) => ({ ...copy(r), type: 'pathway' })) },
    inputs: copy(form.inputs).map((i) => (i.element === '' ? omit(i, ['element']) : i)),
    parameters: copy(form.parameters).map((p) => ({ ...(p.units?.length === 0 ? omit(p, ['units']) : p), enabledByDefault: false })),
    rules: copy(form.rules), tests: copy(form.tests),
    provenance: { ...copy(k.provenance), origin: t.origin, basis: t.basis },
    sourceNote: t.sourceNote,
  };
  if (form.governance !== null) spec.governance = copy(form.governance);
  try {
    return { ok: true, artefact: rulePack(spec) };
  } catch (e) {
    const code = e instanceof SdkError ? e.code : 'S-003';
    const sentence = SDK_REFUSALS.find((r) => r.code === code)?.sentence ?? SDK_REFUSALS[2].sentence;
    return { ok: false, errors: [{ code, where: e instanceof SdkError ? whereOf(e.path) : 'form', sentence }] };
  }
}

const inputRead = (form, id) => form.rules.some((r) => reads(r?.when, 'input', id));
const paramUsed = (form, id) => form.rules.some((r) => reads(r?.when, 'parameter', id)) || form.tests.some((t) => Array.isArray(t?.enables) && t.enables.some((e) => e?.parameter === id));
const draftOnly = (form, fn) => (form.editable === true ? fn() : refuse(form, 6));

export function setText(form, name, value) {
  return draftOnly(form, () => (RULE_TEXT_NAMES.includes(name) && typeof value === 'string' ? done({ ...copy(form), text: { ...form.text, [name]: value } }) : refuse(form, 2)));
}

// `doc` is a built pathway. The range is its bare version (an exact range). One entry per pathway id.
export function addPathway(form, doc) {
  return draftOnly(form, () => {
    const m = doc?.manifest;
    if (!isObj(m) || m.type !== 'pathway' || typeof m.id !== 'string' || typeof m.version !== 'string' || form.scope.some((r) => r.id === m.id)) return refuse(form, 3);
    return done({ ...copy(form), scope: [...copy(form.scope), { id: m.id, range: m.version }] });
  });
}
export function removePathway(form, id) {
  return draftOnly(form, () => (form.scope.some((r) => r.id === id) ? done({ ...copy(form), scope: form.scope.filter((r) => r.id !== id) }) : refuse(form, 2)));
}

export const addInput = (form) => draftOnly(form, () => done({ ...copy(form), inputs: [...copy(form.inputs), { id: '', concept: '', element: '', read: 'latest' }] }));
export function setInput(form, i, name, value) {
  return draftOnly(form, () => {
    if (!inList(form.inputs, i) || !INPUT_NAMES.includes(name) || typeof value !== 'string') return refuse(form, 2);
    if (name === 'id' && value !== form.inputs[i].id && inputRead(form, form.inputs[i].id)) return refuse(form, 4);
    const c = copy(form); c.inputs[i][name] = value; return done(c);
  });
}
export function removeInput(form, i) {
  return draftOnly(form, () => {
    if (!inList(form.inputs, i)) return refuse(form, 2);
    if (inputRead(form, form.inputs[i].id)) return refuse(form, 4);
    return done({ ...copy(form), inputs: form.inputs.filter((_, j) => j !== i) });
  });
}

// A parameter is declared only: the form has no member for a value, a default or a number, and no way to enable it.
export const addParameter = (form) => draftOnly(form, () => done({ ...copy(form), parameters: [...copy(form.parameters), { id: '', label: '', kind: 'interval', units: [], suppliedBy: '' }] }));
export function setParameter(form, i, name, value) {
  return draftOnly(form, () => {
    if (!inList(form.parameters, i) || !PARAMETER_NAMES.includes(name)) return refuse(form, 2);
    if (name === 'units' ? !strings(value) : typeof value !== 'string') return refuse(form, 2);
    if (name === 'id' && value !== form.parameters[i].id && paramUsed(form, form.parameters[i].id)) return refuse(form, 5);
    const c = copy(form); c.parameters[i][name] = value; return done(c);
  });
}
export function removeParameter(form, i) {
  return draftOnly(form, () => {
    if (!inList(form.parameters, i)) return refuse(form, 2);
    return paramUsed(form, form.parameters[i].id) ? refuse(form, 5) : done({ ...copy(form), parameters: form.parameters.filter((_, j) => j !== i) });
  });
}
