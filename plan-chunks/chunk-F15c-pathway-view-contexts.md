# Chunk F15c: pathway composer view, contexts and report (Studio repo)

Prototype. Synthetic data only. Not for clinical use.

## Why this row exists
F15a drew texts and elements, F15b drew sections. F15c draws the contexts (grouping labels per condition) with the agreement report and a Propose button. Its own mount; F16 puts the three together. Not wired; `index.html` unchanged. Grouping labels only: no clinical logic, no number.

## What exists
`src/pathway-contexts.js` (F14a): `addContext(form, tag)`, `setContextLabel`, `setContextElement(form, index, id, on)`, `removeContext`, `contextReport(form, artefacts)` rows `{ element, tags, listedUnder, agrees }` (`tags` and `agrees` are `null` when the element is not loaded), `proposeContexts`. `KNOWN_CONTEXTS` (diabetes, ckd, hypertension) is exported by `vendor/ccis/ccis-validator-concept.js`. `form.contexts`: `{ id, label, elements }`. Pattern: `src/pathway-sections-view.js` (F15b, 101 lines) and `src/pathway-form-view.js` (F15a): no form state, no model calls, `textContent` and `.value` only, one change and one click listener, `data-edit` attributes, `showErrors`, `READ_ONLY`. A model error for contexts has `where` equal to `contexts` (the form's `whereOf` keeps the first path segment), so the contexts container carries `data-where="contexts"`; `form` is also accepted.

## What to build (1 module, 1 test)
New `src/pathway-contexts-view.js` (about 100 lines), `mountPathwayContexts({ document, root, onEdit })`, returns `{ setForm, showErrors, clear }`. `setForm(form, { report })`: `report` is the `contextReport` rows, computed by F16 (the view calls no model function). Draws:
- one `details` per context: id as plain text, a label input, one checkbox per picked element (`form.elements`, checked when listed), a Remove context button;
- an Add context select of `KNOWN_CONTEXTS` not yet used, with a button (nothing sent when none is left);
- the report as a table: element, tags (text, or "not loaded" when `null`), listed under, and "agrees" as Yes, No or "Unknown"; a row that does not agree gets the class `mismatch` and the sentence "The element tags and the contexts differ.";
- a Propose contexts button with the note "Adds missing contexts from the tags on the elements; removes nothing."
Reports (never applies): `{ kind: 'context-label', index, value }`, `{ kind: 'context-element', index, id, on }`, `{ kind: 'remove-context', index }`, `{ kind: 'add-context', tag }`, `{ kind: 'propose' }`. A non-editable form: all controls disabled and `READ_ONLY` shown. Empty `report` or no contexts: the table or list is simply empty with a short line, no error.

## Files to read (5 at most)
This tracker; `plan-chunks/01-core.md`; `src/pathway-sections-view.js` (whole); `src/pathway-contexts.js` lines 50 to 63; `test/pathway-sections-view.test.js` lines 1 to 30 (jsdom setup).

## Files to change
New: `src/pathway-contexts-view.js`, `test/pathway-contexts-view.test.js`. Edit: `CHANGELOG.md`, tracker rows. No dependency. No `DECISIONS.md` row unless a choice is made.

## Tests (at most 8 cases, jsdom)
1 draws a details per context with a checkbox per picked element, the right ones checked, and the Add select without used tags; 2 label edit and Remove report the right shape; 3 checking and unchecking an element report `context-element` with `on` true and false; 4 add-context reports a tag, and nothing when all three tags are used; 5 the report table shows Yes, No and Unknown rows with `mismatch` only on No, and "not loaded" for `null` tags; 6 Propose reports `{ kind: 'propose' }`; a non-editable form disables controls and shows the sentence; 7 hostile strings in ids, labels, element ids and report tags appear as text; `showErrors` marks `contexts`; setForm twice keeps one listener; 8 no inline handler, no `innerHTML`, no browser storage in the module source.

## Tests to run
The new test, `pathway-sections-view`, then `node --test` and `npm run build:check`. At most 3 breakage checks: use `innerHTML` for a tag (case 7); mark every row `mismatch` (case 5); send `on` inverted (case 3). Restore each.

## Size guard
Module about 100 lines. If it passes 130 lines, STOP and split the report table into F15e.

## Safety notes
Context ids, labels and tags from a package are untrusted text (rule 9). The report is information for the author, never a block or a clinical claim. No FHIR (ED-20).

## Context impact
F16 mounts the three views, passes `available` and `report`, applies each edit with the F14, F14a and F14b model functions, and shows build errors through `showErrors`.
