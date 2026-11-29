// EMR PACKAGE BUNDLE MODEL (row F27a): the F27 publish bundle as the file the EMR reads, `ccis-package-bundle/1` (ED-80, ED-181).
// Pure: no DOM, clock, network, randomness or storage. Prototype. Synthetic data only. Not for clinical use.
// Artefact text is untrusted: it moves only as parsed canonical JSON; sentences are fixed and quote nothing.
// The EMR reader needs every pathway's pinned elements in the same bundle, so they are added from the catalogue market.
import { canonicalize, checksumOf } from '../vendor/ccis/ccis-compile.js';
import { compareSemver } from '../vendor/ccis/ccis-validator.js';

export const PACKAGE_FORMAT = 'ccis-package-bundle/1';
export const PACKAGE_LIMITS = Object.freeze({ artefacts: 60, bytes: 1000000 }); // as the EMR reader (package-import.js)
export const PACKAGE_SENTENCES = Object.freeze({
  notReady: 'There is no publish bundle to turn into a package file. Build a publish bundle first.',
  tooMany: 'The package file would hold more artefacts than the EMR reads in one go. Publish fewer artefacts at a time.',
  tooLarge: 'The package file would be larger than the EMR reads in one go. Publish fewer artefacts at a time.',
  missing: 'A pathway names an element that is neither in this bundle nor in the catalogue, so no package file was made.',
  unreadable: 'An artefact could not be put in canonical form, so no package file was made.',
});

const refuse = (code) => ({ ok: false, code, sentence: PACKAGE_SENTENCES[code], bundle: null, text: null });
const cmp = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : compareSemver(a.version, b.version));

// -> { ok, code?, sentence?, bundle: { format, artefacts: [{ checksum, document }] } | null, text | null }
export function buildPackageBundle({ bundle, catalogue = null, limits = PACKAGE_LIMITS } = {}) {
  if (!bundle || bundle.ok !== true || !Array.isArray(bundle.entries) || !bundle.files || typeof bundle.files !== 'object') return refuse('notReady');
  const items = new Map(); // "id@version" -> { id, version, text }
  for (const e of bundle.entries) {
    if (typeof bundle.files[e.path] !== 'string') return refuse('notReady');
    items.set(`${e.id}@${e.version}`, { id: e.id, version: e.version, text: bundle.files[e.path] });
  }
  const market = catalogue && catalogue.market && catalogue.market.index && Array.isArray(catalogue.market.index.entries) && catalogue.market.files ? catalogue.market : null;
  const parsed = [];
  for (const it of items.values()) {
    let doc;
    try { doc = JSON.parse(it.text); } catch { return refuse('unreadable'); }
    parsed.push({ it, doc });
  }
  for (const { doc } of parsed) {
    if (!doc || !doc.manifest || doc.manifest.type !== 'pathway' || !Array.isArray(doc.elements)) continue;
    for (const ref of doc.elements) {
      if (!ref || typeof ref.id !== 'string' || typeof ref.range !== 'string') continue;
      const key = `${ref.id}@${ref.range}`;
      if (items.has(key)) continue;
      const hit = market && market.index.entries.find((x) => x.id === ref.id && x.version === ref.range);
      const text = hit && market.files[hit.path];
      if (typeof text !== 'string') return refuse('missing');
      items.set(key, { id: hit.id, version: hit.version, text });
    }
  }
  const sorted = [...items.values()].sort(cmp);
  if (sorted.length > limits.artefacts) return refuse('tooMany');
  const artefacts = [];
  let bytes = 0;
  for (const it of sorted) {
    let document;
    try { document = JSON.parse(it.text); } catch { return refuse('unreadable'); }
    const c = canonicalize(document);
    if (!c.ok) return refuse('unreadable');
    bytes += c.text.length;
    if (bytes > limits.bytes) return refuse('tooLarge');
    artefacts.push({ checksum: checksumOf(c.text), document });
  }
  const out = { format: PACKAGE_FORMAT, artefacts };
  const t = canonicalize(out);
  if (!t.ok) return refuse('unreadable');
  return { ok: true, bundle: out, text: t.text };
}
