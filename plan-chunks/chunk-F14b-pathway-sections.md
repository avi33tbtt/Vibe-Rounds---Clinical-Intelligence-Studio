# Chunk F14b: section editing in the composer model (Studio repo)

Prototype. Synthetic data only. Not for clinical use.

## Why this row exists
F14 puts every picked element in the last section (`main` if none) and keeps sections otherwise untouched. The author cannot add, rename, remove or move sections or items. F14b adds that to the form model. Layout only: no clinical logic, no number (rules 3, 4). No view (F15), nothing stored, no clock, no network.

## What exists
`src/pathway-form.js` (124 lines, after F14a): `form.sections` is a list of `{ id, label, items }`. An item is `{ kind: 'element', element, ...kept }` or `{ kind: 'section', section }`. SDK (`ccis-sdk-pathway.js` lines 31 to 40): a section needs `id`, `label` and at least 1 item; a section item names a section like `core.problems`. Validator `ccis-validator-entryform.js`: V5-036 item element must be in the pathway, V5-037 every pathway element must be placed, V5-041 section name must be in `SECTION_NAMES` (line 7), V5-042 section ids unique, V5-043 warning for `core.care-episode`. `PATHWAY_FORM_REFUSALS` has P-001 to P-008; P-005 is "That is not a known section name."

## What to build (1 new module, 1 test; no edit to `pathway-form.js` except one export if needed)
New `src/pathway-sections.js`, pure, frozen results, same `{ ok, form }` or `{ ok:false, code, sentence, form }` shape as F14 (about 75 lines):
- `addSection(form, id, label)`: id must be non-empty text and not already used (P-009 "That section is already in the pathway."); starts with no items (see below).
- `renameSection(form, index, label)`: text only.
- `removeSection(form, index)`: its items move to the end of the previous section (the next one if it was first); none lost; refused (P-003) if it is the only section.
- `moveSection(form, index, by)` and `moveItem(form, from, to)` where `from` and `to` are `{ section, item }` positions; positions out of range give P-003.
- `addSectionItem(form, index, name)`: adds `{ kind: 'section', section: name }`; the name must be in `SECTION_NAMES` (P-005).
- `removeSectionItem(form, at)`: only a `section` item; an element item is refused (P-003), because elements leave only through `removeElement`.
Empty sections: the SDK refuses a section with no items, so `addSection` leaves an empty one in the form and `pathwayFromForm` is changed to skip sections with no items. That edit is 1 line in `pathway-form.js`: write `sections.filter((s) => s.items.length > 0)`. Ids are authored text, so refusals name no value.

## Files to read (5 at most)
This tracker; `plan-chunks/01-core.md`; `src/pathway-form.js`; `vendor/ccis/ccis-validator-entryform.js` lines 1 to 50 (already read in planning); `test/pathway-contexts.test.js` lines 1 to 22 (builders).

## Files to change
New: `src/pathway-sections.js`, `test/pathway-sections.test.js`. Edit: `src/pathway-form.js` (1 line, the filter, plus the P-009 sentence), `CHANGELOG.md`, tracker rows. `index.html` unchanged. No dependency. At most 1 `DECISIONS.md` row (ED-165: empty sections are dropped at build; removing a section moves its items).

## Tests (at most 8 cases)
1 `addSection` works, refuses a repeat id and non-text; 2 `renameSection`; 3 `removeSection` moves items to the previous section (next if first), loses none, refuses the last section; 4 `moveSection` and `moveItem` reorder, refuse out of range; 5 `addSectionItem` accepts a known name, refuses an unknown (P-005); `removeSectionItem` refuses an element item; 6 a built pathway with two sections, a section item and an empty section passes all eight layers with `validatePanel` (care-episode warning allowed only if used); a pathway whose element is in no section fails V5-037; 7 round trip of an opened pathway with sections gives identical bytes (F14 tests stay green); 8 frozen results, input unchanged, no value quoted in refusals.

## Tests to run
The new test, `pathway-form`, `pathway-contexts`, `validate-panel`, then `node --test` and `npm run build:check`. At most 3 breakage checks: allow an unknown section name (case 5); let `removeSection` drop its items (case 3); remove the empty-section filter (case 6). Restore each.

## Size guard
New module about 75 lines. If it passes 100 lines, STOP and split item moves into F14d.

## Safety notes
Layout only. Section names come from the CCIS list, never guessed from labels (rule 5). Labels and ids are untrusted text. No FHIR (ED-20).

## Context impact
F15 draws sections, contexts and the report together; F16 wires them.
