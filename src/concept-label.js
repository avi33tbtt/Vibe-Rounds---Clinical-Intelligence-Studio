// CONCEPT LABELS (plan row U1.7b): the label first, the concept key second. Prototype. Synthetic data only. Not for clinical use.
// Pure: no DOM, clock, storage or network. A label is for people only; matching, owners and bindings always use the key.
// Where a label comes from: the loaded `local` concept package (its `display`), else the `display` an element field already carries
// on its concept binding. Nothing is written into an element: an element's bytes and checksum do not change because of a label.
// Text from a file is untrusted: control characters become spaces, long text is cut; the views use textContent only.

export const MAX_LABEL = 80;
const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

export function cleanLabel(v) {
  if (typeof v !== 'string') return '';
  // eslint-disable-next-line no-control-regex
  const s = v.replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ').replace(/\s+/g, ' ').trim();
  return s.length > MAX_LABEL ? `${s.slice(0, MAX_LABEL)}...` : s;
}

// 'Label (key)'. No label, or a label equal to the key: the key alone. Nothing is invented.
export function labelFirst(label, key) {
  const l = cleanLabel(label);
  const k = typeof key === 'string' ? key : '';
  if (l === '' || l === k) return k;
  return k === '' ? l : `${l} (${k})`;
}

// code -> display, from the fields of the given elements (top-level and module fields). The first display found for a code wins.
export function displaysFromElements(artefacts) {
  const by = new Map();
  for (const a of Array.isArray(artefacts) ? artefacts : []) {
    if (!isObj(a)) continue;
    const fields = [...(Array.isArray(a.fields) ? a.fields : []), ...(Array.isArray(a.modules) ? a.modules.flatMap((m) => (isObj(m) && Array.isArray(m.fields) ? m.fields : [])) : [])];
    for (const f of fields) {
      if (!isObj(f) || !isObj(f.concept) || typeof f.concept.code !== 'string') continue;
      const d = cleanLabel(f.concept.display);
      if (d !== '' && !by.has(f.concept.code)) by.set(f.concept.code, d);
    }
  }
  return (code) => (typeof code === 'string' ? by.get(code) : undefined);
}

// One lookup over several sources, in order. A source is a function key -> label | undefined.
export const firstLabel = (...sources) => (key) => { for (const s of sources) { const v = s(key); if (typeof v === 'string' && v !== '') return v; } return undefined; };

// The loaded concept package (as concept-picker.js reads it) as a source.
export const packageLabels = (pkg) => (key) => (pkg && Array.isArray(pkg.concepts) ? pkg.concepts.find((k) => k.key === key)?.display : undefined);

// Shorthand: the text for a key.
export const conceptText = (labelOf, key) => labelFirst(typeof labelOf === 'function' ? labelOf(key) : undefined, key);
