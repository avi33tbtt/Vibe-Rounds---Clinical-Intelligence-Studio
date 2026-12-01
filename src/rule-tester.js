// RULE TESTER MODEL (row F25a): run a rule pack form on a synthetic sample context and report what each rule did. Pure: no clock,
// network, randomness, storage or DOM. Prototype. Synthetic data only. Not for clinical use.
//
// The pack is built from the form, the context is bound with the vendored binder and the vendored evaluator runs with NO parameters
// passed, so every parameter stays disabled (rule 3). The form is never changed and no test is written. A prompt is shown, never acted
// on (rule 4). Message text comes from the author's template and is untrusted (rule 9): it is returned as data. Refusals are fixed
// Studio sentences and never quote an input.
import { rulePackFromForm } from './rule-form.js';
import { bindRuleInputs } from '../vendor/ccis/ccis-rules-bind.js';
import { evaluateRulePack } from '../vendor/ccis/ccis-rules.js';

export const TESTER_REFUSALS = Object.freeze({
  pack: 'The record checks do not build yet, so they cannot be tested.',
  context: 'The sample is not a context the rules can read.',
  time: 'The time of the test is missing or is not a valid instant.',
});
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
const refuse = (k) => ({ ok: false, sentence: TESTER_REFUSALS[k] });

export function runRuleTest({ form, context, asOf } = {}) {
  const built = form ? rulePackFromForm(form) : { ok: false };
  if (!built.ok) return refuse('pack');
  if (typeof asOf !== 'string' || !ISO.test(asOf) || !Number.isFinite(Date.parse(asOf))) return refuse('time');
  const pack = built.artefact;
  const bound = bindRuleInputs({ pack, context });
  if (!bound.ok) return refuse('context');
  const run = evaluateRulePack({ pack, bound: bound.bound, asOf });
  if (!run.ok) return refuse('pack');
  const prompts = run.prompts.map((p) => ({ ...p, recordRefs: [...p.recordRefs] }));
  const rows = pack.rules.map((r) => {
    const p = prompts.find((x) => x.ruleId === `${pack.manifest.id}.${r.id}`);
    if (p) return { rule: r.id, outcome: 'fired', message: p.message, severity: p.severity, recordRefs: p.recordRefs };
    return { rule: r.id, outcome: run.notEvaluated.includes(r.id) ? 'not-evaluated' : 'did-not-fire' };
  });
  return { ok: true, packChecksum: run.packChecksum, asOf: run.asOf, rows, prompts };
}
