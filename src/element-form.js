// ELEMENT EDITOR MODEL (row F8): form state to a contextual element through the vendored SDK, and back. Pure: no clock,
// network, randomness, storage or DOM. Prototype. Synthetic data only. Not for clinical use.
//
// The form holds strings, as inputs give them. `kept` holds every member the form does not edit, copied untouched, so a round
// trip loses nothing. The SDK `element()` is the only builder; the validator layers stay with F12. An error names a place
// in the form and carries the SDK's fixed sentence; it never quotes a value (values are untrusted).
import { element } from '../vendor/ccis/ccis-sdk-element.js';
import { SDK_REFUSALS, SdkError } from '../vendor/ccis/ccis-sdk.js';
import { STANDARD_VERSION } from '../vendor/ccis/ccis-validation-record.js';

export const ELEMENT_FORM_REFUSALS = Object.freeze([
  { code: 'E-001', sentence: 'This is not a contextual element the editor can open.' },
  { code: 'E-002', sentence: 'Only a draft can be edited.' },
  { code: 'E-003', sentence: 'That name or position is not part of the form.' },
]);
export const TEXT_NAMES = Object.freeze(['id', 'name', 'version', 'publisherName', 'purpose', 'setting', 'population', 'rationale', 'origin', 'basis']);
export const FIELD_NAMES = Object.freeze(['key', 'label', 'type', 'min', 'max', 'epistemic', 'sourceClasses', 'units', 'decimals', 'timeSemantics', 'constraints']);
const LISTS = ['epistemic', 'sourceClasses', 'units', 'constraints'];

const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const copy = (x) => JSON.parse(JSON.stringify(x));
const omit = (o, keys) => Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k)));
const freeze = (v) => { if (v !== null && typeof v === 'object') { Object.values(v).forEach(freeze); Object.freeze(v); } return v; };
const strings = (a) => Array.isArray(a) && a.every((s) => typeof s === 'string');
const num = (s) => (/^\d+$/.test(s) ? Number(s) : s); // anything else stays a string and the SDK refuses it

const blankField = () => ({ key: '', label: '', type: 'string', min: '0', max: '1', epistemic: [], sourceClasses: [], units: null, decimals: '', timeSemantics: '', constraints: null, kept: {} });
const blankText = () => Object.fromEntries(TEXT_NAMES.map((n) => [n, '']));

export function newForm() {
  return freeze({
    editable: true,
    text: blankText(),
    exclusions: [],
    fields: [blankField()],
    kept: { root: {}, manifest: { type: 'contextual-element', status: 'draft', standard: { version: STANDARD_VERSION } }, publisher: {}, intent: {}, provenance: {} },
  });
}

export function formFromElement(a) {
  if (!isObj(a) || !isObj(a.manifest) || a.manifest.type !== 'contextual-element' || !isObj(a.intent) || !isObj(a.provenance) || !Array.isArray(a.fields) || !isObj(a.manifest.publisher)) return { ok: false, code: 'E-001' };
  const x = copy(a);
  const m = x.manifest, i = x.intent, p = x.provenance;
  const fields = x.fields.map((f) => ({
    key: f.key, label: f.label, type: f.type, min: String(f.cardinality?.min), max: String(f.cardinality?.max),
    epistemic: f.epistemic ?? [], sourceClasses: f.sourceClasses ?? [], units: f.units ?? null,
    decimals: f.precision ? String(f.precision.decimals) : '', timeSemantics: f.timeSemantics ?? '', constraints: f.constraints ?? null,
    kept: omit(f, ['key', 'label', 'type', 'cardinality', 'epistemic', 'sourceClasses', 'units', 'precision', 'timeSemantics', 'constraints']),
  }));
  return {
    ok: true,
    form: freeze({
      editable: m.status === 'draft',
      text: { id: m.id, name: m.name, version: m.version, publisherName: m.publisher.name, purpose: i.purpose, setting: i.setting, population: i.population, rationale: i.rationale, origin: p.origin, basis: p.basis },
      exclusions: i.exclusions ?? [],
      fields,
      kept: {
        root: omit(x, ['manifest', 'intent', 'fields', 'provenance']),
        manifest: omit(m, ['id', 'name', 'version', 'publisher']),
        publisher: omit(m.publisher, ['name']),
        intent: omit(i, ['purpose', 'setting', 'population', 'rationale', 'exclusions']),
        provenance: omit(p, ['origin', 'basis']),
      },
    }),
  };
}

const specField = (f) => {
  const s = { ...copy(f.kept), key: f.key, label: f.label, type: f.type, cardinality: { min: num(f.min), max: num(f.max) }, epistemic: f.epistemic, sourceClasses: f.sourceClasses };
  if (f.units !== null) s.units = f.units;
  if (f.decimals !== '') s.precision = { decimals: num(f.decimals) };
  if (f.timeSemantics !== '') s.timeSemantics = f.timeSemantics;
  if (f.constraints !== null) s.constraints = f.constraints;
  return s;
};

// An SDK path to a place in the form: manifest.id -> text.id, fields.0.cardinality.min -> fields.0.min.
const TEXT_AT = { 'manifest.id': 'id', 'manifest.name': 'name', 'manifest.version': 'version', 'manifest.publisher.name': 'publisherName' };
function whereOf(path) {
  if (TEXT_AT[path]) return `text.${TEXT_AT[path]}`;
  const m = /^(intent|provenance)\.(\w+)/.exec(path);
  if (m) return m[2] === 'exclusions' ? 'exclusions' : `text.${m[2]}`;
  const f = /^fields\.(\d+)(?:\.(\w+))?(?:\.(\w+))?/.exec(path);
  if (f) {
    const member = f[2] === 'cardinality' ? f[3] : f[2] === 'precision' ? 'decimals' : f[2];
    return member ? `fields.${f[1]}.${member}` : `fields.${f[1]}`;
  }
  return path === '' ? 'form' : path.split('.')[0];
}

export function elementFromForm(form) {
  if (!form || form.editable !== true) return { ok: false, errors: [{ code: 'E-002', where: 'form', sentence: ELEMENT_FORM_REFUSALS[1].sentence }] };
  const t = form.text, k = form.kept;
  const spec = {
    ...copy(k.root),
    manifest: { ...copy(k.manifest), id: t.id, name: t.name, version: t.version, publisher: { ...copy(k.publisher), name: t.publisherName } },
    intent: { ...copy(k.intent), purpose: t.purpose, setting: t.setting, population: t.population, rationale: t.rationale, exclusions: form.exclusions },
    provenance: { ...copy(k.provenance), origin: t.origin, basis: t.basis },
    fields: form.fields.map(specField),
  };
  try {
    return { ok: true, artefact: element(spec) };
  } catch (e) {
    const code = e instanceof SdkError ? e.code : 'S-003';
    const sentence = SDK_REFUSALS.find((r) => r.code === code)?.sentence ?? SDK_REFUSALS[2].sentence;
    return { ok: false, errors: [{ code, where: e instanceof SdkError ? whereOf(e.path) : 'form', sentence }] };
  }
}

const refuseEdit = (form) => ({ ok: false, code: 'E-003', form });
const done = (form) => ({ ok: true, form: freeze(form) });
const okIndex = (form, i) => Number.isInteger(i) && i >= 0 && i < form.fields.length;

export function setText(form, name, value) {
  if (!TEXT_NAMES.includes(name) || typeof value !== 'string') return refuseEdit(form);
  return done({ ...copy(form), text: { ...form.text, [name]: value } });
}
export function setField(form, index, name, value) {
  if (!okIndex(form, index) || !FIELD_NAMES.includes(name)) return refuseEdit(form);
  const list = LISTS.includes(name);
  if (list ? !(strings(value) || ((name === 'units' || name === 'constraints') && value === null)) : typeof value !== 'string') return refuseEdit(form);
  const c = copy(form);
  c.fields[index][name] = value;
  return done(c);
}
export function addField(form) { const c = copy(form); c.fields.push(blankField()); return done(c); }
export function removeField(form, index) {
  if (!okIndex(form, index) || form.fields.length < 2) return refuseEdit(form);
  const c = copy(form);
  c.fields.splice(index, 1);
  return done(c);
}
export function moveField(form, index, delta) {
  if (!okIndex(form, index) || !Number.isInteger(delta) || !okIndex(form, index + delta)) return refuseEdit(form);
  const c = copy(form);
  c.fields.splice(index + delta, 0, c.fields.splice(index, 1)[0]);
  return done(c);
}
