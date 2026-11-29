// CATALOGUE MODEL (row F5): a picked market folder, loaded through the CCIS loader and listed by type and version. Pure and
// synchronous: no file, network, clock, randomness or browser storage. Prototype. Synthetic data only. Not for clinical use.
//
// `loadMarket` (vendored ccis-market.js, reached through ccis-app-market.js) is the only gate: checksums, lint and canonical
// form. This module never parses a market itself. Rows hold index data only, never an artefact body. Text from a market is
// untrusted data: held as is, escaped by the view (F6).
import { loadFromFiles, marketView, refusalView } from '../vendor/ccis/ccis-app-market.js';
import { PUBLISHABLE_TYPES, resolve } from '../vendor/ccis/ccis-market.js';
import { compareSemver } from '../vendor/ccis/ccis-validator.js';

export const OTHER_GROUP = 'other';

const deepFreeze = (v) => {
  if (v !== null && typeof v === 'object') { Object.values(v).forEach(deepFreeze); Object.freeze(v); }
  return v;
};
const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

// items: [{ path, text }] as the browser gives them (first path segment is the chosen folder).
export function loadCatalogue(items) {
  try {
    const r = loadFromFiles(items);
    if (r.ok !== true) return { ok: false, refusal: refusalView(r.refusal ?? r) };
    const rows = marketView(r.market).rows.map((row) => ({ ...row, key: `${row.id}@${row.version}` }));
    return { ok: true, catalogue: deepFreeze({ market: r.market, rows }) };
  } catch {
    return { ok: false, refusal: refusalView(null) };
  }
}

// Groups in PUBLISHABLE_TYPES order, then `other`; each group sorted by id, then semver. Nothing is dropped.
export function listByType(catalogue) {
  const known = new Set(PUBLISHABLE_TYPES);
  const order = [...PUBLISHABLE_TYPES, OTHER_GROUP];
  return order
    .map((type) => ({
      type,
      rows: catalogue.rows
        .filter((row) => (type === OTHER_GROUP ? !known.has(row.type) : row.type === type))
        .slice()
        .sort((a, b) => cmp(a.id, b.id) || compareSemver(a.version, b.version) || cmp(a.key, b.key)),
    }))
    .filter((g) => g.rows.length > 0);
}

// The artefact body for one listed key, as a fresh plain copy, or { ok: false } (unknown key or a blocked status).
export function artefactOf(catalogue, key) {
  const row = catalogue.rows.find((r) => r.key === key);
  if (!row) return { ok: false };
  const r = resolve({ market: catalogue.market, ref: { id: row.id, type: row.type, version: row.version } });
  if (r.ok !== true || r.entry.version !== row.version) return { ok: false };
  return { ok: true, artefact: JSON.parse(JSON.stringify(r.artefact)) };
}
