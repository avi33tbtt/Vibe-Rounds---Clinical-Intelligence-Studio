// COMPOSITION MODEL (row F17): source pathways, the shared-concept report, an owner choice per second-owner concept and the composed
// element group, all through the vendored CCIS `composeGroup`. Pure: no clock, network, randomness, storage or DOM.
// Prototype. Synthetic data only. Not for clinical use. Composition is by reference and matching is by concept key, never by label.
// Ids and CCIS blocker messages are untrusted data: refusals here use fixed sentences and never quote a value.
import { composeGroup } from '../vendor/ccis/ccis-compose-group.js';
import { STANDARD_VERSION } from '../vendor/ccis/ccis-validation-record.js';
import { elementsFrom } from './concept-report.js';
import { listByType, artefactOf } from './catalogue.js';
import { listArtefacts, getArtefact } from './workspace.js';

export const COMPOSITION_REFUSALS = Object.freeze([
  { code: 'C-001', sentence: 'Pick at least two available pathways first.' },
  { code: 'C-002', sentence: 'That name or value is not part of the composition.' },
  { code: 'C-003', sentence: 'That pathway is not available, or is already picked.' },
]);
export const COMPOSITION_TEXT_NAMES = Object.freeze(['id', 'name', 'version', 'publisherName', 'purpose', 'setting', 'population', 'rationale', 'origin', 'basis']);

const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const copy = (x) => JSON.parse(JSON.stringify(x));
const freeze = (v) => { if (v !== null && typeof v === 'object') { Object.values(v).forEach(freeze); Object.freeze(v); } return v; };
const refuse = (c, i) => ({ ok: false, code: COMPOSITION_REFUSALS[i].code, sentence: COMPOSITION_REFUSALS[i].sentence, composition: c });
const done = (c) => ({ ok: true, composition: freeze(c) });
const isPathway = (a) => isObj(a) && a.manifest?.type === 'pathway';

export function newComposition() {
  return freeze({ pathways: [], choices: {}, text: { ...Object.fromEntries(COMPOSITION_TEXT_NAMES.map((n) => [n, ''])), exclusions: [] } });
}

// -> [{ key, artefact }] of type `pathway`, the workspace winning over the catalogue, sorted by key.
export function pathwaysFrom({ catalogue = null, workspace = null } = {}) {
  const byKey = new Map();
  if (catalogue) {
    for (const g of listByType(catalogue).filter((x) => x.type === 'pathway')) {
      for (const row of g.rows) { const r = artefactOf(catalogue, row.key); if (r.ok && isPathway(r.artefact)) byKey.set(row.key, r.artefact); }
    }
  }
  if (workspace) {
    for (const row of listArtefacts(workspace)) { const a = getArtefact(workspace, row.key); if (isPathway(a)) byKey.set(row.key, a); }
  }
  return [...byKey].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)).map(([key, artefact]) => ({ key, artefact }));
}

export function setCompositionText(c, name, value) {
  if (!COMPOSITION_TEXT_NAMES.includes(name) || typeof value !== 'string') return refuse(c, 1);
  return done({ ...copy(c), text: { ...copy(c.text), [name]: value } });
}
export function setCompositionExclusions(c, lines) {
  if (!Array.isArray(lines) || !lines.every((s) => typeof s === 'string')) return refuse(c, 1);
  return done({ ...copy(c), text: { ...copy(c.text), exclusions: [...lines] } });
}
export function pickPathway(c, key, available) {
  const ok = typeof key === 'string' && Array.isArray(available) && available.some((p) => p?.key === key) && !c.pathways.includes(key);
  return ok ? done({ ...copy(c), pathways: [...c.pathways, key] }) : refuse(c, 2);
}
export function removePathway(c, key) {
  return c.pathways.includes(key) ? done({ ...copy(c), pathways: c.pathways.filter((k) => k !== key) }) : refuse(c, 2);
}
// Whether the field is a real owner field is decided by CCIS at compose time (a `bad-choice` blocker).
export function chooseOwner(c, concept, element, key) {
  if (![concept, element, key].every((s) => typeof s === 'string' && s !== '')) return refuse(c, 1);
  return done({ ...copy(c), choices: { ...copy(c.choices), [concept]: { element, key } } });
}
export function clearChoice(c, concept) {
  if (!Object.hasOwn(c.choices, concept)) return refuse(c, 1);
  const choices = copy(c.choices);
  delete choices[concept];
  return done({ ...copy(c), choices });
}

// -> CCIS result, deep-frozen: { ok, report, blockers } or { ok, ready, group, bytes, revisions, notes }; or a C-001 refusal.
export function compose(c, sources) {
  const have = new Map(pathwaysFrom(sources).map((p) => [p.key, p.artefact]));
  const picked = c.pathways.filter((k) => have.has(k)).map((k) => copy(have.get(k)));
  if (picked.length < 2) return freeze({ ok: false, code: COMPOSITION_REFUSALS[0].code, sentence: COMPOSITION_REFUSALS[0].sentence });
  const t = c.text;
  const r = composeGroup({
    manifest: { id: t.id, name: t.name, version: t.version, publisher: { name: t.publisherName }, standardVersion: STANDARD_VERSION },
    intent: { purpose: t.purpose, setting: t.setting, population: t.population, exclusions: [...t.exclusions], rationale: t.rationale },
    provenance: { origin: t.origin, basis: t.basis },
    pathways: picked,
    elements: copy(elementsFrom(sources)),
    choices: copy(c.choices),
  });
  return freeze(copy(r));
}
