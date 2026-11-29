// ANALYTICS ATTACH MODEL (row F20): attach a published analytics package to a pathway form and check, with no patient data,
// whether they fit (CCIS static compatibility, ED-130). Pure: no clock, network, randomness, storage or DOM.
// Prototype. Synthetic data only. Not for clinical use.
//
// A static result says the pieces fit, never that a result is valid or may run (rule 4). Matching is by id and version only
// (rule 5). Refusals name no value. A package is pinned by its exact version as a bare range (ED-163, ED-168).
import { resolveStaticCompat } from '../vendor/ccis/ccis-compat.js';
import { PATHWAY_FORM_REFUSALS, pathwayFromForm } from './pathway-form.js';

export const REQUIREMENTS = Object.freeze(['optional', 'required']);

const copy = (x) => JSON.parse(JSON.stringify(x));
const freeze = (v) => { if (v !== null && typeof v === 'object') { Object.values(v).forEach(freeze); Object.freeze(v); } return v; };
const refuse = (form, code) => ({ ok: false, code, sentence: PATHWAY_FORM_REFUSALS.find((r) => r.code === code).sentence, form });
const done = (form) => ({ ok: true, form: freeze(form) });
const listOf = (form) => form.analytics ?? [];

// `doc` is a held analytics document. One entry per package id; requirement is `optional` unless `required` is given.
export function attachAnalytics(form, doc, requirement = 'optional') {
  const m = doc?.manifest;
  if (!m || m.type !== 'analytics-package' || typeof m.id !== 'string' || typeof m.version !== 'string') return refuse(form, 'P-011');
  if (listOf(form).some((a) => a.ref.id === m.id)) return refuse(form, 'P-010');
  if (!REQUIREMENTS.includes(requirement)) return refuse(form, 'P-003');
  const c = copy(form);
  c.analytics = [...listOf(form).map(copy), { ref: { type: 'analytics-package', id: m.id, range: m.version }, requirement, kept: {} }];
  return done(c);
}
export function setRequirement(form, id, requirement) {
  if (!REQUIREMENTS.includes(requirement) || !listOf(form).some((a) => a.ref.id === id)) return refuse(form, 'P-003');
  const c = copy(form);
  c.analytics = listOf(form).map((a) => ({ ...copy(a), requirement: a.ref.id === id ? requirement : a.requirement }));
  return done(c);
}
export function detachAnalytics(form, id) {
  if (!listOf(form).some((a) => a.ref.id === id)) return refuse(form, 'P-003');
  const c = copy(form);
  c.analytics = listOf(form).filter((a) => a.ref.id !== id).map(copy);
  return done(c);
}

const FAILS = ['incompatible', 'not-eligible'];
// `held`: documents the Studio holds (elements and packages). `runtime`: the CCIS runtime description.
export function attachReport(form, held, runtime) {
  const built = pathwayFromForm(form);
  if (!built.ok) return freeze({ ok: false, errors: built.errors });
  const pathway = copy(built.artefact);
  const result = resolveStaticCompat({ pathway, held: [...(Array.isArray(held) ? held : []), pathway], runtime });
  const dataReadiness = result.pathway.checks.find((c) => c.check === 4)?.state ?? 'not-assessed';
  const packages = result.packages.map((p) => ({
    id: p.ref.id, requirement: p.requirement, outcome: p.outcome, outcomeLabel: p.outcomeLabel, needed: p.needed,
    blocks: p.requirement === 'required' && FAILS.includes(p.outcome),
  }));
  return freeze({
    ok: true, resultForm: result.resultForm,
    pathway: { outcome: result.pathway.outcome, outcomeLabel: result.pathway.outcomeLabel, needed: result.pathway.needed },
    dataReadiness, packages, blocked: packages.some((p) => p.blocks),
  });
}
