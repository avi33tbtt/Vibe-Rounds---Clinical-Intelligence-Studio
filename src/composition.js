// COMPOSITION MODEL (row F17): source pathways, the shared-concept report, an owner choice per second-owner concept and the composed
// element group, all through the vendored CCIS `composeGroup`. Pure: no clock, network, randomness, storage or DOM.
// Prototype. Synthetic data only. Not for clinical use. Composition is by reference and matching is by concept key, never by label.
// Ids and CCIS blocker messages are untrusted data: refusals here use fixed sentences and never quote a value.
import { composeGroup } from '../vendor/ccis/ccis-compose-group.js';
import { composePathway } from '../vendor/ccis/ccis-compose-pathway.js';
import { PLACEHOLDER_STAGE } from './pathway-form.js';
import { STANDARD_VERSION } from '../vendor/ccis/ccis-validation-record.js';
import { elementsFrom } from './concept-report.js';
import { listByType, artefactOf } from './catalogue.js';
import { listArtefacts, getArtefact } from './workspace.js';

export const COMPOSITION_REFUSALS = Object.freeze([
  { code: 'C-001', sentence: 'Pick at least two available pathways first.' },
  { code: 'C-002', sentence: 'That name or value is not part of the composition.' },
  { code: 'C-003', sentence: 'That pathway is not available, or is already picked.' },
  { code: 'C-004', sentence: 'Resolve the owner revisions and build the group first.' },
]);
export const COMPOSITION_TEXT_NAMES = Object.freeze(['id', 'name', 'version', 'publisherName', 'purpose', 'setting', 'population', 'rationale', 'origin', 'basis', 'pathwayId', 'pathwayName', 'pathwayVersion', 'scope', 'intendedUse']);

const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const copy = (x) => JSON.parse(JSON.stringify(x));
const freeze = (v) => { if (v !== null && typeof v === 'object') { Object.values(v).forEach(freeze); Object.freeze(v); } return v; };
const refuse = (c, i) => ({ ok: false, code: COMPOSITION_REFUSALS[i].code, sentence: COMPOSITION_REFUSALS[i].sentence, composition: c });
const done = (c) => ({ ok: true, composition: freeze(c) });
const isPathway = (a) => isObj(a) && a.manifest?.type === 'pathway';

export function newComposition() {
  return freeze({ pathways: [], stagesFrom: null, extraAnalytics: [], standardVersion: null, choices: {}, text: { ...Object.fromEntries(COMPOSITION_TEXT_NAMES.map((n) => [n, ''])), exclusions: [], pathwayExclusions: [] } });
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
export function setPathwayExclusions(c, lines) {
  if (!Array.isArray(lines) || !lines.every((s) => typeof s === 'string')) return refuse(c, 1);
  return done({ ...copy(c), text: { ...copy(c.text), pathwayExclusions: [...lines] } });
}
export function pickPathway(c, key, available) {
  const ok = typeof key === 'string' && Array.isArray(available) && available.some((p) => p?.key === key) && !c.pathways.includes(key);
  return ok ? done({ ...copy(c), pathways: [...c.pathways, key] }) : refuse(c, 2);
}
export function removePathway(c, key) {
  return c.pathways.includes(key) ? done({ ...copy(c), pathways: c.pathways.filter((k) => k !== key), stagesFrom: c.stagesFrom === key ? null : (c.stagesFrom ?? null) }) : refuse(c, 2);
}
export const COMPOSITION_STANDARDS = Object.freeze(['0.1.0', '0.2.0']);
// The standard version written into the group and pathway manifests; null keeps the vendored default (ED-191).
export function chooseStandard(c, v) {
  return v === null || COMPOSITION_STANDARDS.includes(v) ? done({ ...copy(c), standardVersion: v }) : refuse(c, 1);
}
// The pathway whose stages the composed pathway keeps (ED-189): a picked key, or null for the placeholder stage.
export function chooseStages(c, key) {
  return key === null || (typeof key === 'string' && c.pathways.includes(key)) ? done({ ...copy(c), stagesFrom: key }) : refuse(c, 1);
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

// Extra analytics are held as references only (ED-190): the body is never copied.
export function addExtraAnalytics(c, doc, requirement = 'optional', range) {
  const m = doc?.manifest;
  const text = (x) => typeof x === 'string' && x !== '';
  const have = c.extraAnalytics ?? [];
  const r = range === undefined ? m?.version : range;
  if (m?.type !== 'analytics-package' || !text(m.id) || !text(m.version) || !['optional', 'required'].includes(requirement) || !text(r) || have.some((x) => x.ref.id === m.id)) return refuse(c, 1);
  const extraAnalytics = [...copy(have), { ref: { id: m.id, range: r }, requirement, version: m.version }].sort((a, b) => (a.ref.id < b.ref.id ? -1 : 1));
  return done({ ...copy(c), extraAnalytics });
}
export function removeExtraAnalytics(c, id) {
  const have = c.extraAnalytics ?? [];
  return have.some((x) => x.ref.id === id) ? done({ ...copy(c), extraAnalytics: copy(have.filter((x) => x.ref.id !== id)) }) : refuse(c, 1);
}

// -> CCIS result, deep-frozen: { ok, report, blockers } or { ok, ready, group, bytes, revisions, notes }; or a C-001 refusal.
const pickedFrom = (c, sources) => {
  const have = new Map(pathwaysFrom(sources).map((p) => [p.key, p.artefact]));
  return c.pathways.filter((k) => have.has(k)).map((k) => copy(have.get(k)));
};
export function compose(c, sources) {
  const picked = pickedFrom(c, sources);
  if (picked.length < 2) return freeze({ ok: false, code: COMPOSITION_REFUSALS[0].code, sentence: COMPOSITION_REFUSALS[0].sentence });
  const t = c.text;
  const r = composeGroup({
    manifest: { id: t.id, name: t.name, version: t.version, publisher: { name: t.publisherName }, standardVersion: c.standardVersion ?? STANDARD_VERSION },
    intent: { purpose: t.purpose, setting: t.setting, population: t.population, exclusions: [...t.exclusions], rationale: t.rationale },
    provenance: { origin: t.origin, basis: t.basis },
    pathways: picked,
    elements: copy(elementsFrom(sources)),
    choices: copy(c.choices),
  });
  return freeze(copy(r));
}

// -> { group, pathway } deep-frozen. The pathway is built only from a ready group (ED-167); otherwise pathway is null with pathwayNote.
export function composeAll(c, sources) {
  const group = compose(c, sources);
  if (!(group.ok === true && group.ready === true)) return freeze({ group: copy(group), pathway: null, pathwayNote: { code: COMPOSITION_REFUSALS[3].code, sentence: COMPOSITION_REFUSALS[3].sentence } });
  const t = c.text;
  let stages = [copy(PLACEHOLDER_STAGE)];
  if (c.stagesFrom) {
    const src = pathwaysFrom(sources).find((p) => p.key === c.stagesFrom)?.artefact;
    if (!Array.isArray(src?.stages) || src.stages.length === 0) return freeze({ group: copy(group), pathway: null, pathwayNote: { code: COMPOSITION_REFUSALS[3].code, sentence: COMPOSITION_REFUSALS[3].sentence } });
    stages = copy(src.stages);
  }
  const r = composePathway({
    manifest: { id: t.pathwayId, name: t.pathwayName, version: t.pathwayVersion, publisher: { name: t.publisherName }, standardVersion: c.standardVersion ?? STANDARD_VERSION },
    group: copy(group.group),
    pathways: pickedFrom(c, sources),
    elements: copy(elementsFrom(sources)),
    scope: t.scope,
    intendedUse: t.intendedUse,
    exclusions: [...t.pathwayExclusions],
    stages,
    extraAnalytics: (c.extraAnalytics ?? []).map((x) => ({ ref: { id: x.ref.id, range: x.ref.range, type: 'analytics-package' }, requirement: x.requirement, version: x.version })),
  });
  return freeze({ group: copy(group), pathway: copy(r) });
}
