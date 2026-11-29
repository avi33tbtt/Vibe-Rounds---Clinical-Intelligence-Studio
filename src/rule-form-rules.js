// RULE PACK FORM MODEL, rules (row F23a): add, edit and remove `missing` and `conflicting` rules over declared inputs. Pure: no clock,
// network, randomness, storage or DOM. Prototype. Synthetic data only. Not for clinical use.
//
// The form fixes the expression, so no free-form condition, number or literal can be typed (rule 3). A rule describes what to check and
// the message to show; it never orders or changes data (rule 4). Rules of any other shape are copied through and can only be removed.
// Refusals come from `RULE_FORM_REFUSALS` (rule-form.js) and never quote a value (rule 9).
import { RULE_FORM_REFUSALS } from './rule-form.js';

export const FORM_RULE_KINDS = Object.freeze(['missing', 'conflicting']);
export const RULE_EDIT_NAMES = Object.freeze(['id', 'severity', 'template']);
export const MAX_RULES = 20;

const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const copy = (x) => JSON.parse(JSON.stringify(x));
const freeze = (v) => { if (v !== null && typeof v === 'object') { Object.values(v).forEach(freeze); Object.freeze(v); } return v; };
const code = (c) => RULE_FORM_REFUSALS.findIndex((r) => r.code === c);
const refuse = (form, c) => ({ ok: false, code: c, sentence: RULE_FORM_REFUSALS[code(c)].sentence, form });
const done = (form) => ({ ok: true, form: freeze(form) });
const inList = (list, i) => Number.isInteger(i) && i >= 0 && i < list.length;
const ref = (id) => ({ ref: 'input', id });
const expression = (kind, ids) => (kind === 'missing'
  ? { op: 'not', args: [{ op: 'is-present', args: [ref(ids[0])] }] }
  : { op: 'ne', args: [ref(ids[0]), ref(ids[1])] });
const isRef = (e) => isObj(e) && Object.keys(e).length === 2 && e.ref === 'input' && typeof e.id === 'string';
const argsOf = (e, op, n) => (isObj(e) && Object.keys(e).length === 2 && e.op === op && Array.isArray(e.args) && e.args.length === n ? e.args : null);

// 'missing', 'conflicting' or null (any other shape).
export function ruleShape(rule) {
  const w = rule?.when;
  const m = argsOf(w, 'not', 1);
  const p = m && argsOf(m[0], 'is-present', 1);
  if (p && isRef(p[0])) return 'missing';
  const c = argsOf(w, 'ne', 2);
  return c && isRef(c[0]) && isRef(c[1]) && c[0].id !== c[1].id ? 'conflicting' : null;
}
const idsOf = (rule) => (ruleShape(rule) === 'missing' ? [rule.when.args[0].args[0].id] : rule.when.args.map((a) => a.id));

// Null when the input ids fit the kind: one declared id for missing, two different declared ids for conflicting.
function badIds(form, kind, ids) {
  if (!Array.isArray(ids) || ids.length !== (kind === 'missing' ? 1 : 2) || ids.some((x) => typeof x !== 'string') || new Set(ids).size !== ids.length) return 'R-003';
  return ids.every((x) => form.inputs.some((i) => i.id === x)) ? null : 'R-010';
}
const draftOnly = (form, fn) => (form.editable === true ? fn() : refuse(form, 'R-007'));
const named = (form, rule) => form.tests.some((t) => t?.rule === rule.id);

export function addRule(form, kind, inputIds) {
  return draftOnly(form, () => {
    if (!FORM_RULE_KINDS.includes(kind)) return refuse(form, 'R-003');
    if (form.rules.length >= MAX_RULES) return refuse(form, 'R-011');
    const bad = badIds(form, kind, inputIds);
    if (bad) return refuse(form, bad);
    const rule = { id: '', kind, severity: 'info', when: expression(kind, inputIds), message: { template: '' } };
    return done({ ...copy(form), rules: [...copy(form.rules), rule] });
  });
}

export function setRule(form, i, name, value) {
  return draftOnly(form, () => {
    if (!inList(form.rules, i) || !RULE_EDIT_NAMES.includes(name) || typeof value !== 'string') return refuse(form, 'R-003');
    const r = form.rules[i];
    if (ruleShape(r) === null) return refuse(form, 'R-008');
    if (name === 'severity' && !['info', 'attention'].includes(value)) return refuse(form, 'R-003');
    if (name === 'id' && value !== r.id && named(form, r)) return refuse(form, 'R-009');
    const c = copy(form);
    if (name === 'template') c.rules[i].message = { ...c.rules[i].message, template: value }; else c.rules[i][name] = value;
    return done(c);
  });
}

export function setRuleInputs(form, i, inputIds) {
  return draftOnly(form, () => {
    if (!inList(form.rules, i)) return refuse(form, 'R-003');
    const kind = ruleShape(form.rules[i]);
    if (kind === null) return refuse(form, 'R-008');
    const bad = badIds(form, kind, inputIds);
    if (bad) return refuse(form, bad);
    const c = copy(form); c.rules[i].when = expression(kind, inputIds); return done(c);
  });
}

export function removeRule(form, i) {
  return draftOnly(form, () => {
    if (!inList(form.rules, i)) return refuse(form, 'R-003');
    if (named(form, form.rules[i])) return refuse(form, 'R-009');
    return done({ ...copy(form), rules: form.rules.filter((_, j) => j !== i) });
  });
}

export const ruleInputs = (rule) => (ruleShape(rule) === null ? null : idsOf(rule));
