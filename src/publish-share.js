// PUBLISH SHARE FILE (task U1.2): the files of a publish bundle as ONE json file, so the Marketplace merge can read it directly and nobody
// has to rename `artefacts__<id>__<version>.json` back into folders. Pure: no DOM, clock, network, randomness or storage.
// Prototype. Synthetic data only. Not for clinical use. Artefact text is untrusted: it is only a string inside the file and is judged by the
// CCIS market loader on the other side (checksums, paths, screens). A checksum proves bytes, not the publisher (signing is G4).
// Format `studio-market-files/1`: { format, files: { "index.json": text, "artefacts/<id>/<version>.json": text, ... } }, keys sorted.
// The Marketplace `scripts/merge-market.js --from-file` holds a copy of parseShare; keep the two in step (docs/PUBLISH-TO-MARKETPLACE.md).
import { indexText } from '../vendor/ccis/ccis-market.js';

export const SHARE_FORMAT = 'studio-market-files/1';
export const SHARE_FILE_NAME = 'studio-market-files.json';
export const SHARE_PATH = /^artefacts\/[a-z0-9][a-z0-9.-]*\/[0-9][0-9A-Za-z.+-]*\.json$/;
export const SHARE_LIMITS = Object.freeze({ files: 5000 });

// -> { name, path, text, kind: 'share' } or null when the bundle is not ok.
export function shareFile(bundle) {
  if (!bundle || bundle.ok !== true || !Array.isArray(bundle.entries)) return null;
  const files = { 'index.json': indexText({ index: { entries: bundle.entries } }) };
  for (const e of bundle.entries) files[e.path] = bundle.files[e.path];
  const sorted = Object.fromEntries(Object.entries(files).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
  return { name: SHARE_FILE_NAME, path: SHARE_FILE_NAME, text: `${JSON.stringify({ format: SHARE_FORMAT, files: sorted }, null, 2)}\n`, kind: 'share' };
}

// text -> { ok: true, files: { path: text } } or { ok: false, id } (a rule id only, never file text).
export function parseShare(text) {
  let j;
  try { j = JSON.parse(text); } catch { return { ok: false, id: 'SHARE-JSON' }; }
  if (!j || typeof j !== 'object' || Array.isArray(j) || j.format !== SHARE_FORMAT) return { ok: false, id: 'SHARE-FORMAT' };
  if (!j.files || typeof j.files !== 'object' || Array.isArray(j.files)) return { ok: false, id: 'SHARE-FILES' };
  const names = Object.keys(j.files);
  if (names.length > SHARE_LIMITS.files) return { ok: false, id: 'SHARE-TOO-MANY' };
  if (typeof j.files['index.json'] !== 'string') return { ok: false, id: 'SHARE-NO-INDEX' };
  for (const n of names) {
    if (n !== 'index.json' && !SHARE_PATH.test(n)) return { ok: false, id: 'SHARE-PATH' };
    if (typeof j.files[n] !== 'string') return { ok: false, id: 'SHARE-TEXT' };
  }
  return { ok: true, files: { ...j.files } };
}
