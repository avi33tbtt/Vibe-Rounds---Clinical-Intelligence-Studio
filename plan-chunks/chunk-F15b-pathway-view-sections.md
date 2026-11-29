# Chunk F15b: pathway composer view, sections (Studio repo)

Prototype. Synthetic data only. Not for clinical use.

## Why this row exists
F15a drew texts, exclusions and picked elements. F15b draws the layout: sections and their items, with the F14b operations as buttons. It is its own mount in its own container (F16 puts it under the basics). Not wired; `index.html` unchanged. Layout only: no clinical logic, no number.

## What exists
`src/pathway-sections.js` (F14b): `addSection`, `renameSection`, `removeSection`, `moveSection`, `moveItem` (`from` and `to` are `{ section, item }`; `to.item` is the position after the item has left), `addSectionItem`, `removeSectionItem`. `form.sections`: `{ id, label, items }`; items are `{ kind: 'element', element }` or `{ kind: 'section', section }`. `SECTION_NAMES` is exported by `vendor/ccis/ccis-validator-entryform.js` (line 7). Pattern: `src/pathway-form-view.js` (F15a, 86 lines): `mountPathwayBasics({ document, root, onEdit })`, `{ setForm, showErrors, clear }`, no state, no model calls, `textContent` and `.value` only, one change and one click listener, `data-edit` attributes, error `where` strings such as `sections.1`.

## What to build (1 module, 1 test)
New `src/pathway-sections-view.js` (about 100 lines), `mountPathwaySections({ document, root, onEdit })`, returns `{ setForm, showErrors, clear }`. `setForm(form)` draws one `details` per section (`data-where="sections.<i>"`): the id as plain text, a label input, the items as a list (an element item shows its element id; a section item shows its name), and buttons. Reports (never applies):
- `{ kind: 'rename-section', index, value }` (label change), `{ kind: 'move-section', index, delta }` (Move up or down), `{ kind: 'remove-section', index }`;
- `{ kind: 'move-item', from, to }`: Up and Down move inside the section (`to.item` is `item - 1` or `item + 1`; no button at the ends); a "Move to section" select lists the other sections and reports `to = { section: n, item: <length of that section> }`;
- `{ kind: 'remove-section-item', at: { section, item } }`, only on section items (an element item has no Remove here: it leaves through the basics view);
- `{ kind: 'add-section-item', index, name }` from a select of `SECTION_NAMES` per section;
- `{ kind: 'add-section', id, label }` from two text inputs and an Add section button at the end (empty text sends nothing).
Notes: an empty section shows "Empty sections are left out when the pathway is built."; a non-editable form disables every control and shows "Only a draft can be edited." (reuse the constant `READ_ONLY` from `pathway-form-view.js`).

## Files to read (5 at most)
This tracker; `plan-chunks/01-core.md`; `src/pathway-form-view.js` (whole, 86 lines); `src/pathway-sections.js` lines 1 to 20; `test/pathway-form-view.test.js` lines 1 to 30 (jsdom setup).

## Files to change
New: `src/pathway-sections-view.js`, `test/pathway-sections-view.test.js`. Edit: `CHANGELOG.md`, tracker rows. No dependency. No `DECISIONS.md` row unless a choice is made.

## Tests (at most 8 cases, jsdom)
1 draws one details per section with its items and the right buttons (no Up on the first item, no Down on the last, no Remove on an element item); 2 rename, move-section and remove-section report the right shape and the view applies nothing; 3 Up, Down and Move to section report `move-item` with the right `to`; 4 add-section-item reports a name from the select; remove-section-item reports `at`; 5 add-section reports id and label, and empty text sends nothing; 6 non-editable form: controls disabled, sentence shown; empty section note shown; 7 hostile strings in ids, labels and section names appear as text, no element created; `showErrors` marks `sections.1`; setForm twice keeps one listener; 8 no inline handler, no `innerHTML`, no browser storage in the module source.

## Tests to run
The new test, `pathway-form-view`, then `node --test` and `npm run build:check`. At most 3 breakage checks: use `innerHTML` for a label (case 7); show Remove on element items (case 1); compute `to.item` wrongly for Up (case 3). Restore each.

## Size guard
Module about 100 lines. If it passes 130 lines, STOP and split the item controls into F15d.

## Safety notes
Section ids, labels and names are untrusted text (rule 9): plain text only, never a URL followed. No FHIR (ED-20).

## Context impact
F15c draws contexts and the report. F16 mounts the three views and applies each edit with the F14, F14a and F14b model functions.
