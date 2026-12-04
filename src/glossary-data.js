// U3.4a2: the parsed glossary, read once from glossary.json (same pattern as plain-errors-data.js). Prototype. Synthetic data only. Not for clinical use.
import raw from '../glossary.json' with { type: 'json' };
import { parseGlossary } from './glossary.js';

const parsed = parseGlossary(raw);
if (parsed.errors) throw new Error(`glossary.json is not valid: ${parsed.errors[0]}`);
export const GLOSSARY = parsed;
