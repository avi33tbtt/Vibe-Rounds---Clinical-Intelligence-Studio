// PUBLISH BUNDLE MODEL (row F27): workspace artefacts in, a market change out (new canonical files, new index entries, a sorted
// manifest with a checksum), through the CCIS publisher, all or nothing. Pure: no DOM, clock, network, randomness or storage.
// Prototype. Synthetic data only. Not for clinical use. Artefact text is untrusted: it goes through the CCIS publisher and out as
// canonical text only; sentences are fixed and quote nothing. A checksum proves bytes, not the publisher (signing is G4).
import { emptyMarket, publishArtefact, indexText, PUBLISHABLE_TYPES } from '../vendor/ccis/ccis-market.js';
import { canonicalize, checksumOf } from '../vendor/ccis/ccis-compile.js';
import { compareSemver } from '../vendor/ccis/ccis-validator.js';
import { listArtefacts, getArtefact } from './workspace.js';

export const BUNDLE_FORMAT = 'studio-publish-bundle/1';
export const BANNER = 'Prototype. Synthetic data only. Not for clinical use.';
export const BUNDLE_SENTENCES = Object.freeze({
  empty: 'There is nothing to publish. Save an item to the work file first.',
  nothingNew: 'Every chosen item is already published with the same bytes. There is nothing new to publish.',
  refused: 'At least one item was refused, so no share package was made. Read the rows, fix the item, then try again.',
  published: 'The share package is ready. It has not been published: open a pull request on the shared library to do that.',
});
// Each artefact is published after the types it may need.
const RANK = Object.fromEntries(['contextual-element', 'element-group', 'analytics-package', 'pathway', 'rule-pack'].map((t, i) => [t, i]));
const isMarketLike = (m) => m && typeof m === 'object' && m.index && Array.isArray(m.index.entries) && m.files && typeof m.files === 'object';

// Inside one type, an artefact follows the same-type artefacts of this set that it references (stable; a cycle keeps the current order).
function byReference(list, workspace) {
  const keys = new Set(list.map((r) => r.key));
  const needs = new Map(list.map((r) => {
    const refs = getArtefact(workspace, r.key)?.manifest?.references;
    return [r.key, (Array.isArray(refs) ? refs : []).filter((x) => x && x.type === r.type).map((x) => `${x.id}@${x.version}`).filter((k) => keys.has(k) && k !== r.key)];
  }));
  const out = [], left = list.slice();
  while (left.length) {
    const i = left.findIndex((r) => needs.get(r.key).every((k) => out.some((o) => o.key === k)));
    out.push(...left.splice(i < 0 ? 0 : i, 1));
  }
  return out;
}

const emptyResult = (outcome, results) => ({ ok: false, outcome, sentence: BUNDLE_SENTENCES[outcome], results, files: {}, entries: [], manifest: null, manifestChecksum: null });

// -> { ok, outcome, sentence, results: [{ key, outcome, code?, sentence?, detail? }], files, entries, manifest, manifestChecksum }
export function buildPublishBundle({ workspace, catalogue = null, keys = null } = {}) {
  const rows = workspace && workspace.entries ? listArtefacts(workspace) : [];
  const wanted = Array.isArray(keys) ? keys : null;
  const results = [];
  if (wanted) for (const k of wanted) if (!rows.some((r) => r.key === k)) results.push({ key: String(k), outcome: 'skipped', code: 'unknown-key' });
  const chosen = rows.filter((r) => wanted === null || wanted.includes(r.key));
  for (const r of chosen) if (!PUBLISHABLE_TYPES.includes(r.type)) results.push({ key: r.key, outcome: 'skipped', code: 'type-not-publishable' });
  const todo = byReference(chosen.filter((r) => PUBLISHABLE_TYPES.includes(r.type)).sort((a, b) => (RANK[a.type] - RANK[b.type]) || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0)), workspace);
  if (todo.length === 0) return emptyResult('empty', results);

  const base = catalogue && isMarketLike(catalogue.market) ? catalogue.market : emptyMarket();
  let market = base;
  const added = [];
  let refused = false;
  for (const r of todo) {
    const p = publishArtefact({ market, artefact: JSON.parse(JSON.stringify(getArtefact(workspace, r.key))) });
    if (!p.ok) { refused = true; results.push({ key: r.key, outcome: 'refused', code: p.refusal.id, sentence: p.refusal.reason, detail: p.refusal.detail }); continue; }
    market = p.market;
    if (p.unchanged) { results.push({ key: r.key, outcome: 'unchanged' }); continue; }
    added.push(p.entry);
    results.push({ key: r.key, outcome: 'published' });
  }
  if (refused) return emptyResult('refused', results);
  if (added.length === 0) return emptyResult('nothingNew', results);

  const files = {};
  for (const e of added) files[e.path] = market.files[e.path];
  const entries = added.slice().sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : compareSemver(a.version, b.version)));
  const manifest = {
    format: BUNDLE_FORMAT,
    banner: BANNER,
    base: base.index.entries.length === 0 ? null : checksumOf(indexText(base)),
    entries: entries.map((e) => ({ id: e.id, type: e.type, version: e.version, checksum: e.checksum, path: e.path })),
  };
  return { ok: true, outcome: 'published', sentence: BUNDLE_SENTENCES.published, results, files, entries, manifest, manifestChecksum: checksumOf(canonicalize(manifest).text) };
}
