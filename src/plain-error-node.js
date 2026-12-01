// U2.5b: one way to show a refusal. Three plain sentences (what happened, why it matters, what to do next) and the code in a collapsed "Details".
// Prototype. Synthetic data only. Not for clinical use. Text reaches the page only through the `el` helper (textContent), so a hostile string stays text.
// Display only: the code, the stored sentence and the place are kept word for word inside Details.
import { describe, cleanText } from './plain-errors.js';
import { PLAIN_ERRORS } from './plain-errors-data.js';

export const DETAILS_LABEL = 'Details';

// e: { code, sentence?, where? }. Returns a div.error (callers may add data-error or role). `extra` are further plain lines kept inside Details (for example file paths).
export function plainErrorNode(el, e, extra = []) {
  const d = describe(PLAIN_ERRORS, e?.code);
  const box = el('div', undefined, 'error');
  box.append(el('p', d.what), el('p', d.why), el('p', d.next));
  const more = el('details');
  more.append(el('summary', DETAILS_LABEL), el('p', d.details));
  const sentence = cleanText(e?.sentence);
  if (sentence !== '') more.append(el('p', `Program wording: ${sentence}`));
  const where = cleanText(e?.where);
  if (where !== '') more.append(el('p', `Place: ${where}`));
  for (const x of extra) { const t = cleanText(x); if (t !== '') more.append(el('p', t)); }
  box.append(more);
  return box;
}
