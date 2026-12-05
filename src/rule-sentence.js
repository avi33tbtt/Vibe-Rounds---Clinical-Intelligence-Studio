// RULE SENTENCE (row U3.4d1): one plain sentence for a record check, from the rule object. Pure: no DOM, clock, network or storage.
// Prototype. Synthetic data only. Not for clinical use. Draft wording (U2.2, U2.6).
//
// Only the two kinds the form offers (`missing`, `conflicting`, found by `ruleShape`). The sentence says what the check looks for and
// what kind of note it shows. It holds no threshold, no figure and no advice, and never repeats the rule's message text. The only
// untrusted text is an input id: control characters become spaces and it is cut at 60 characters; the caller shows it as text.
import { ruleShape } from './rule-form-rules.js';

export const UNKNOWN_SENTENCE = 'This record check has a shape the form does not describe. It is kept as it is.';
const NOTE = { info: 'an information note', attention: 'an attention note' };
const clean = (s) => { const t = String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim(); return t.length > 60 ? `${t.slice(0, 60)}...` : t; };

// `labelOf(inputId)` is optional and may return a plain label for an input; without it, or when it returns nothing, the id is used.
export function ruleSentence(rule, labelOf) {
  const kind = ruleShape(rule);
  if (kind === null) return UNKNOWN_SENTENCE;
  const ids = kind === 'missing' ? [rule.when.args[0].args[0].id] : rule.when.args.map((a) => a.id);
  const name = (id) => { const l = typeof labelOf === 'function' ? labelOf(id) : undefined; return clean(typeof l === 'string' && l !== '' ? l : id) || 'an input'; };
  const note = NOTE[rule.severity] ?? 'a note';
  return kind === 'missing'
    ? `If ${name(ids[0])} is missing from the record, show ${note}.`
    : `If ${name(ids[0])} and ${name(ids[1])} disagree in the record, show ${note}.`;
}
