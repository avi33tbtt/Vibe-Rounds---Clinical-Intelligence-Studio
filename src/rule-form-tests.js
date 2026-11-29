// RULE PACK FORM MODEL, synthetic tests (row F23b): add, edit and remove the tests of a rule, and report which required cases are
// still missing. Pure: no clock, network, randomness, storage or DOM. Prototype. Synthetic data only. Not for clinical use.
//
// A test names a rule and a fixture NAME; it holds no patient data (rule 1). `synthetic` has no setter and is always true. A test may
// enable a declared parameter for that test only; the pack's parameters stay disabled by default (rule 3). Coverage is a report: it
// never adds a test. Refusals never quote a value (rule 9).
import { RULE_FORM_REFUSALS } from './rule-form.js';

export const RULE_TEST_REFUSALS = Object.freeze([
  { code: 'R-012', sentence: 'That rule is not in the pack.' },
  { code: 'R-013', sentence: 'That parameter is not declared.' },
]);
export const TEST_EXPECTS = Object.freeze(['fires', 'does-not-fire', 'not-evaluated']);
export const TEST_EDIT_NAMES = Object.freeze(['id', 'rule', 'fixture', 'expect']);
export const MAX_TESTS = 60;

const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const copy = (x) => JSON.parse(JSON.stringify(x));
const freeze = (v) => { if (v !== null && typeof v === 'object') { Object.values(v).forEach(freeze); Object.freeze(v); } return v; };
const sentence = (c) => [...RULE_FORM_REFUSALS, ...RULE_TEST_REFUSALS].find((r) => r.code === c).sentence;
const refuse = (form, c) => ({ ok: false, code: c, sentence: sentence(c), form });
const done = (form) => ({ ok: true, form: freeze(form) });
const inList = (list, i) => Number.isInteger(i) && i >= 0 && i < list.length;
const draftOnly = (form, fn) => (form.editable === true ? fn() : refuse(form, 'R-007'));
const hasRule = (form, id) => typeof id === 'string' && form.rules.some((r) => r?.id === id);
const paramsOf = (e, out = new Set()) => {
  if (Array.isArray(e)) e.forEach((x) => paramsOf(x, out));
  else if (isObj(e)) { if (e.ref === 'parameter' && typeof e.id === 'string') out.add(e.id); Object.values(e).forEach((x) => paramsOf(x, out)); }
  return out;
};
const enablesAll = (t, params) => params.every((p) => Array.isArray(t.enables) && t.enables.some((e) => e?.parameter === p));

export function addTest(form, ruleId) {
  return draftOnly(form, () => {
    if (!hasRule(form, ruleId)) return refuse(form, 'R-012');
    if (form.tests.length >= MAX_TESTS) return refuse(form, 'R-003');
    const t = { id: '', rule: ruleId, fixture: '', synthetic: true, enables: [], expect: 'fires' };
    return done({ ...copy(form), tests: [...copy(form.tests), t] });
  });
}

export function setTest(form, i, name, value) {
  return draftOnly(form, () => {
    if (!inList(form.tests, i) || !TEST_EDIT_NAMES.includes(name) || typeof value !== 'string') return refuse(form, 'R-003');
    if (name === 'expect' && !TEST_EXPECTS.includes(value)) return refuse(form, 'R-003');
    if (name === 'rule' && !hasRule(form, value)) return refuse(form, 'R-012');
    const c = copy(form); c.tests[i][name] = value; return done(c);
  });
}

export function setTestEnables(form, i, parameterIds) {
  return draftOnly(form, () => {
    if (!inList(form.tests, i) || !Array.isArray(parameterIds) || parameterIds.some((p) => typeof p !== 'string') || new Set(parameterIds).size !== parameterIds.length) return refuse(form, 'R-003');
    if (!parameterIds.every((p) => form.parameters.some((x) => x.id === p))) return refuse(form, 'R-013');
    const c = copy(form); c.tests[i].enables = parameterIds.map((parameter) => ({ parameter, testOnly: true })); return done(c);
  });
}

export const removeTest = (form, i) => draftOnly(form, () => (inList(form.tests, i) ? done({ ...copy(form), tests: form.tests.filter((_, j) => j !== i) }) : refuse(form, 'R-003')));

// Per rule: the cases no test covers yet (layer 7: CCIS-V7-006, V7-007). Order: fires, does-not-fire, not-evaluated, then the parameter case.
export function testCoverage(form) {
  return freeze(form.rules.filter(isObj).map((rule) => {
    const params = [...paramsOf(rule.when)];
    const mine = form.tests.filter((t) => isObj(t) && t.rule === rule.id);
    const missing = TEST_EXPECTS.filter((c) => !mine.some((t) => t.expect === c && (c !== 'not-evaluated' || enablesAll(t, params))));
    if (params.length > 0 && !mine.some((t) => t.expect === 'not-evaluated' && !enablesAll(t, params))) missing.push('not-evaluated-parameter-disabled');
    return { rule: rule.id, missing };
  }));
}
