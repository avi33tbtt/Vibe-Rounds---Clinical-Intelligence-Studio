// RULE EDIT STATE (row F26a): maps a rule builder view event to the rule form model, lists the pathways that can still be added and
// opens a catalogue entry as a rule pack form. Pure: no DOM, clock, network, randomness or storage. Prototype. Synthetic data only.
// Not for clinical use. Free-text edits never redraw (a redraw would drop focus). Refusals keep the model's code and fixed sentence,
// never a value. No parameter value, threshold or enabled state can be set here (rule 3).
import { setText, addPathway, removePathway, addInput, setInput, removeInput, addParameter, setParameter, removeParameter, formFromRulePack, RULE_FORM_REFUSALS } from './rule-form.js';
import { addRule, setRule, setRuleInputs, removeRule } from './rule-form-rules.js';
import { addTest, setTest, setTestEnables, removeTest } from './rule-form-tests.js';
import { latestElements } from './pathway-state.js';
import { artefactOf } from './catalogue.js';

const FREE_TEXT = { input: ['id', 'concept', 'element'], parameter: ['id', 'label', 'suppliedBy', 'units'], rule: ['id', 'template'], test: ['id', 'fixture'] };
const idOf = (a) => a?.manifest?.id;
const verOf = (a) => String(a?.manifest?.version ?? '');
const sentenceOf = (code) => RULE_FORM_REFUSALS.find((r) => r.code === code).sentence;
const freeze = (v) => { if (v !== null && typeof v === 'object') { Object.values(v).forEach(freeze); Object.freeze(v); } return v; };

function whereOf(e) {
  const k = e?.kind;
  if (k === 'text') return `text.${e.name}`;
  if (k === 'add-pathway' || k === 'remove-pathway') return 'scope';
  const part = { input: 'inputs', 'remove-input': 'inputs', parameter: 'parameters', 'remove-parameter': 'parameters', rule: 'rules', 'rule-inputs': 'rules', 'remove-rule': 'rules', test: 'tests', 'test-enables': 'tests', 'remove-test': 'tests' }[k];
  return part && Number.isInteger(e.index) ? `${part}.${e.index}` : 'form';
}

// -> { ok, form, redraw, where, code?, sentence? }
export function applyRuleEdit(form, edit, pathways = []) {
  const e = edit ?? {};
  const k = e.kind;
  let r;
  if (k === 'text') r = setText(form, e.name, e.value);
  else if (k === 'add-pathway') { const a = latestElements(pathways).find((x) => idOf(x) === e.id); r = a ? addPathway(form, a) : { ok: false, code: 'R-004', sentence: sentenceOf('R-004'), form }; }
  else if (k === 'remove-pathway') r = removePathway(form, e.id);
  else if (k === 'add-input') r = addInput(form);
  else if (k === 'input') r = setInput(form, e.index, e.name, e.value);
  else if (k === 'remove-input') r = removeInput(form, e.index);
  else if (k === 'add-parameter') r = addParameter(form);
  else if (k === 'parameter') r = setParameter(form, e.index, e.name, e.value);
  else if (k === 'remove-parameter') r = removeParameter(form, e.index);
  else if (k === 'add-rule') r = addRule(form, e.ruleKind, e.inputs);
  else if (k === 'rule') r = setRule(form, e.index, e.name, e.value);
  else if (k === 'rule-inputs') r = setRuleInputs(form, e.index, e.inputs);
  else if (k === 'remove-rule') r = removeRule(form, e.index);
  else if (k === 'add-test') r = addTest(form, e.rule);
  else if (k === 'test') r = setTest(form, e.index, e.name, e.value);
  else if (k === 'test-enables') r = setTestEnables(form, e.index, e.parameters);
  else if (k === 'remove-test') r = removeTest(form, e.index);
  else r = { ok: false, code: 'R-003', sentence: sentenceOf('R-003'), form };
  const where = whereOf(e);
  if (!r.ok) return { ok: false, form, redraw: false, where, code: r.code, sentence: r.sentence };
  return { ok: true, form: r.form, redraw: !(k === 'text' || (FREE_TEXT[k] ?? []).includes(e.name)), where };
}

// [{ id, version }] of the latest version per pathway id, sorted by id, with the ids already in scope left out.
export function availablePathways(form, pathways) {
  const inScope = new Set(form.scope.map((s) => s.id));
  return freeze(latestElements(pathways).filter((a) => !inScope.has(idOf(a))).map((a) => ({ id: idOf(a), version: verOf(a) })).sort((p, q) => (p.id < q.id ? -1 : p.id > q.id ? 1 : 0)));
}

export function openRuleFormFromCatalogue(catalogue, key) {
  if (!catalogue || typeof key !== 'string') return { ok: false };
  const a = artefactOf(catalogue, key);
  if (!a.ok) return { ok: false };
  const f = formFromRulePack(a.artefact);
  return f.ok ? { ok: true, form: f.form } : { ok: false };
}
