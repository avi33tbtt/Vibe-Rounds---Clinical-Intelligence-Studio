// FIELD HELP (row U3.4b1): one plain sentence for each box of the question set form. Pure: no DOM, clock, storage or network, no imports.
// Display only: a field name is never changed. The sentences describe the record and the form; they hold no figures, thresholds or advice.
// Wording is `draft-unreviewed` (U2.2, U2.6). Not wired to a screen yet (U3.4b3). Prototype. Synthetic data only. Not for clinical use.
export const TEXT_HELP = Object.freeze({
  id: 'The short name other files use to point at this question set. It never changes once shared.',
  name: 'The name a person sees in lists.',
  version: 'Which edition this is. A shared edition is never edited; the next change gets a new version.',
  publisherName: 'Who is responsible for this question set.',
  purpose: 'What this question set is for, in one or two sentences.',
  setting: 'Where it is meant to be used, for example a ward or a clinic.',
  population: 'Which patients it is meant for.',
  rationale: 'Why these questions were chosen.',
  origin: 'Where the content came from.',
  basis: 'The source or reasoning it rests on.',
});
export const FIELD_HELP = Object.freeze({
  key: 'The short name of this question, used by files. Letters and numbers; it never changes once shared.',
  label: 'The words a person sees next to the box.',
  type: 'What kind of answer is recorded: a number with a unit, a whole number, yes or no, a code, text, a date, or a date and time.',
  min: 'The lowest value the form accepts. It is a limit on typing, not a clinical range.',
  max: 'The highest value the form accepts. It is a limit on typing, not a clinical range.',
  epistemic: 'How sure the record is about this answer, for example measured or reported.',
  sourceClasses: 'Where the answer may come from, for example a device or a person.',
  units: 'The units this answer may be given in, one per line.',
  decimals: 'How many digits after the decimal point are kept.',
  timeSemantics: 'Which time goes with the answer: when it happened, when it was written down, or when the sample was taken.',
  constraints: 'Extra rules the form checks when the answer is typed, one per line.',
  exclusions: 'Situations in which this question set does not apply, one per line.',
});

const own = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);
// Where a field is: 'text' (a question set box), 'field' (a question's box) or 'exclusions'. Unknown names give nothing, never a guess.
export function helpFor(where, name) {
  if (where === 'text' && own(TEXT_HELP, name)) return { name, sentence: TEXT_HELP[name] };
  if (where === 'field' && own(FIELD_HELP, name)) return { name, sentence: FIELD_HELP[name] };
  if (where === 'exclusions') return { name: 'exclusions', sentence: FIELD_HELP.exclusions };
  return undefined;
}
