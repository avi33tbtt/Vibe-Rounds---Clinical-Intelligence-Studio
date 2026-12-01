// U2.5b: the parsed plain-language error text, read once from plain-errors.json. Prototype. Synthetic data only. Not for clinical use.
// A bad file stops the page at start-up rather than showing half a table (a test checks the shipped file).
import raw from '../plain-errors.json' with { type: 'json' };
import { parsePlainErrors } from './plain-errors.js';

const parsed = parsePlainErrors(raw);
if (parsed.errors) throw new Error(`plain-errors.json is not valid: ${parsed.errors[0]}`);
export const PLAIN_ERRORS = parsed;
