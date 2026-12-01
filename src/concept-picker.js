// CONCEPT PICKER (row F11): the concepts of a `local` terminology package, and a field's `concept` binding. Not wired (F11b).
// Prototype. Synthetic data only. Not for clinical use. Package text is untrusted: textContent only; nothing stored, no network.
import { labelFirst } from './concept-label.js';
import { makeDom } from '../vendor/ccis/ccis-app-dom.js';
import { canonicalize } from '../vendor/ccis/ccis-compile.js';
import { validateArtefact } from '../vendor/ccis/ccis-validator.js';

export const MAX_PACKAGE_CHARS = 1_000_000;
export const PICKER_SENTENCES = Object.freeze({
  notPackage: 'The file is not a clinical item package.',
  tooLarge: 'The clinical item package file is too large.',
  notLocal: 'The package is not for the local code system.',
  failed: 'The package did not pass the CCIS checks.',
  read: 'The file could not be read.',
  notEditable: 'Only a draft can be edited.',
  badField: 'That field does not exist.',
  badConcept: 'That clinical item is not in the package or is deprecated.',
});
const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const refuse = (sentence) => ({ ok: false, sentence });
const freeze = (v) => { if (v !== null && typeof v === 'object') { Object.values(v).forEach(freeze); Object.freeze(v); } return v; };

export function loadConceptPackage(text) {
  if (typeof text !== 'string') return refuse(PICKER_SENTENCES.notPackage);
  if (text.length > MAX_PACKAGE_CHARS) return refuse(PICKER_SENTENCES.tooLarge);
  const c = canonicalize(text);
  if (!c.ok) return refuse(PICKER_SENTENCES.notPackage);
  const doc = JSON.parse(c.text);
  if (!isObj(doc) || !isObj(doc.manifest) || doc.manifest.type !== 'terminology-package' || !Array.isArray(doc.concepts)) return refuse(PICKER_SENTENCES.notPackage);
  if (!isObj(doc.codeSystem) || doc.codeSystem.id !== 'local') return refuse(PICKER_SENTENCES.notLocal);
  if (validateArtefact(doc).outcome === 'failed') return refuse(PICKER_SENTENCES.failed);
  const concepts = doc.concepts.map((k) => ({ key: k.key, display: k.display, category: k.category ?? '', deprecated: k.deprecated === true })).sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  return { ok: true, pkg: freeze({ id: doc.manifest.id, version: doc.manifest.version, system: { id: 'local', version: doc.codeSystem.version }, concepts }) };
}

const usable = (pkg, key) => pkg?.concepts?.find((k) => k.key === key && !k.deprecated) ?? null;

export const bindingFor = (pkg, key) => (usable(pkg, key) ? { codeSystem: { id: 'local', version: pkg.system.version }, code: key, mapping: { status: 'mapped' } } : null);
export const conceptOf = (form, index) => form?.fields?.[index]?.kept?.concept?.code ?? null;

// A new frozen form; an empty key clears the concept. The old form is never changed.
export function setConcept(form, index, key, pkg) {
  if (!isObj(form) || form.editable !== true) return refuse(PICKER_SENTENCES.notEditable);
  if (!Number.isInteger(index) || index < 0 || index >= form.fields.length) return refuse(PICKER_SENTENCES.badField);
  const copy = JSON.parse(JSON.stringify(form));
  if (key === '') delete copy.fields[index].kept.concept;
  else {
    const b = bindingFor(pkg, key);
    if (b === null) return refuse(PICKER_SENTENCES.badConcept);
    copy.fields[index].kept.concept = b;
  }
  return { ok: true, form: freeze(copy) };
}

export function mountConceptPicker({ document, root, onState = () => {}, onPick = () => {} }) {
  const { el, text } = makeDom(document);
  const input = el('input');
  input.type = 'file';
  input.accept = '.json';
  input.setAttribute('aria-label', 'Clinical item package file');
  const select = el('select');
  select.setAttribute('aria-label', 'Clinical item');
  const note = el('p', 'No clinical item package is loaded.', 'muted');
  root.append(el('span', 'Clinical item package: '), input, text(' '), select, note);
  let pkg = null;
  const fill = (selected = '') => {
    const none = el('option', '(no clinical item)');
    none.value = '';
    const rows = (pkg?.concepts ?? []).map((k) => { const o = el('option', `${labelFirst(k.display, k.key)}${k.deprecated ? ' (deprecated)' : ''}`); o.value = k.key; o.disabled = k.deprecated; return o; });
    select.replaceChildren(none, ...rows);
    select.value = selected;
  };
  const setPackage = (p) => { pkg = p; fill(); note.textContent = p ? `Loaded ${p.id}@${p.version}: ${p.concepts.length} clinical items.` : 'No clinical item package is loaded.'; onState({ package: p }); };
  input.addEventListener('change', async () => {
    const f = (input.files ?? [])[0];
    if (!f) return;
    let r;
    try { r = loadConceptPackage(await f.text()); } catch { r = refuse(PICKER_SENTENCES.read); }
    if (!r.ok) { note.textContent = `${r.sentence} The loaded package was not changed.`; return; }
    setPackage(r.pkg);
  });
  select.addEventListener('change', () => onPick(select.value));
  fill();
  return { setPackage, setSelected: (key) => fill(key ?? ''), clear: () => setPackage(null), package: () => pkg };
}
