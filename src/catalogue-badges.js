// CATALOGUE BADGES (row U3.4a1): a status becomes icon + word + style class, an item type becomes a plain label. Pure: no DOM, clock, storage or network.
// Display only: ids, versions and fingerprints are never changed. Wording is `draft-unreviewed` (U2.2, U2.6). Not wired to a screen yet (U3.4a2).
// Prototype. Synthetic data only. Not for clinical use.
import { lookup } from './glossary.js';

export const MAX_SHOWN = 40;
const STATUS = {
  published: { word: 'Published', icon: '\u2713', cls: 'badge badge-ok' },
  draft: { word: 'Draft', icon: '\u270E', cls: 'badge badge-info' },
  deprecated: { word: 'Deprecated', icon: '!', cls: 'badge badge-warn' },
  rejected: { word: 'Rejected', icon: '\u2715', cls: 'badge badge-bad' },
  withdrawn: { word: 'Withdrawn', icon: '\u2715', cls: 'badge badge-bad' },
};
// Item type id to the glossary term whose plain name is shown. `pathway` keeps its name (Appendix A); `element-group` has no glossary entry, so its own words are used.
const TYPE_TERM = { 'contextual-element': 'element', 'analytics-package': 'analytics package', 'rule-pack': 'rule pack' };
const TYPE_WORDS = { pathway: 'pathway', 'element-group': 'question set group' };

// Text from a file is untrusted: control characters become spaces and long text is cut. Views must use textContent only.
// eslint-disable-next-line no-control-regex
const clean = (v) => { const s = typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ').replace(/\s+/g, ' ').trim() : ''; return s.length > MAX_SHOWN ? s.slice(0, MAX_SHOWN) : s; };

export function statusBadge(status, deprecated = false) {
  const key = deprecated === true ? 'deprecated' : (typeof status === 'string' ? status.toLowerCase() : '');
  const hit = Object.hasOwn(STATUS, key) ? STATUS[key] : null;
  if (hit) return { ...hit };
  return { word: clean(status) || 'Unknown', icon: '?', cls: 'badge' }; // unknown: shown as stored, never guessed
}

// `glossary` is a parsed glossary (src/glossary.js); without one the plain names of the three glossary-backed types fall back to the id.
export function typeLabel(type, glossary = null) {
  const id = clean(type);
  const term = Object.hasOwn(TYPE_TERM, id) ? TYPE_TERM[id] : null;
  const plain = term ? (glossary ? lookup(glossary, term)?.plain : null) : Object.hasOwn(TYPE_WORDS, id) ? TYPE_WORDS[id] : null;
  return { label: plain || id, id };
}
