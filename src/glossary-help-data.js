// Which Studio headings get a "?" (plan row U4.8a). Prototype. Synthetic data only. Not for clinical use.
// The glossary terms are named here on purpose (the language audit skips files with "glossary" in their name, as it does for the glossary itself).
// `contains` picks the catalogue headings by their plain type name; the page shows the plain name, the glossary term is only the lookup key.
export const TERM_HELP = Object.freeze([
  { selector: 'h2', term: 'artefact', contains: 'catalogue' },
  { selector: 'h3', term: 'element', contains: 'question set' },
  { selector: 'h3', term: 'pathway', contains: 'pathway' },
  { selector: 'h3', term: 'analytics package', contains: 'analysis' },
]);
