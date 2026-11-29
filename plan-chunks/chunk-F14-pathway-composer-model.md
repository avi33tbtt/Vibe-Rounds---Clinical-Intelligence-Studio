# Chunk F14: pathway composer model (Studio repo)

Prototype. Synthetic data only. Not for clinical use.

## Why this row exists
A pathway is a designed, ordered set of elements (rule 5: composition by reference, never by copy). The composer lets an author pick elements, order them into entry-form sections, and build a pathway through the SDK. F14 is the pure model, like `element-form.js` (F8). The original row also set contexts; that is split to F14a so this row fits its guard. View is F15, wiring F16. Nothing is stored, no clock, no network.

## What exists
SDK `pathway(spec)` (`vendor/ccis/ccis-sdk-pathway.js`): required `manifest, scope, intendedUse, exclusions, elements` (each `{ type: 'contextual-element', id, range }`, range required), `stages` (min 1: `id, label, kind` information or report, `entry[]`, `exit[]`); optional `entryForm { sections [{ id, label, items }] }`, `contexts`. An item is `{ kind: 'element', element, fields?, rowGroups?, visibleByDefault? }` or `{ kind: 'section', section }`. Validator layer 5: every pathway element placed in the form (V5-037), items name pathway elements (V5-036), section names from `SECTION_NAMES` in `ccis-validator-entryform.js` (V5-041), section ids unique (V5-042). `listByType`, `artefactOf` (catalogue), `elementsFrom` (F11a), `STANDARD_VERSION` (F8, ED-156).

## What to build (1 module, 1 test)
`src/pathway-form.js`, pure, frozen values, fixed sentences, never quoting a value (about 120 lines):
- `newPathwayForm()`: text `id, name, version, publisherName, scope, intendedUse`, `exclusions []`, `elements []`, `sections []`, `stages` (kept, see below), `kept {}`.
- `pickElement(form, element)`: add `{ id, range: '=<version>' }` for a contextual element chosen from the loaded lists (a draft or any status; one entry per id, a second pick of the same id is refused with a sentence); also appends an element item to the last section, or creates section `main` ("Main") when none.
- `removeElement`, `moveItem(form, sectionIndex, itemIndex, delta)`, `addSection(form)` (unique id `section-N`), `setSectionText`, `removeSection` (its element items return to the last remaining section, never lost), `addSectionItem(form, sectionIndex, name)` for a known `SECTION_NAMES` entry (anything else refused), `moveSection`.
- `pathwayFromForm(form)`: the SDK `pathway()` only; errors become `{ ok: false, where, sentence }` with the SDK's fixed sentence, as F8 does.
- `formFromPathway(artefact)`: only a draft opens (as F8); members the form does not edit (nodes, transitions, timing, analytics, contexts) go to `kept` and are written back untouched.
- Stages: the SDK needs at least one. A new form carries one neutral placeholder stage (`entry`, label "Entry", kind `information`, entry `["Pathway started."]`, exit `["Pathway ended."]`); stage editing is not in this row (a later row if wanted). The placeholder says nothing clinical.
- Standard version from `STANDARD_VERSION`; status `draft`; nothing in the model assigns a number, rule or threshold (rule 3).

## Files to read (5 at most)
This tracker; `plan-chunks/01-core.md`; `src/element-form.js` lines 28 to 133 (pattern, `done`, `copy`); `vendor/ccis/ccis-sdk-pathway.js` lines 40 to 60; `plan-chunks/chunk-B16a-sdk-pathway-entryform.md` (item shapes).

## Files to change
New: `src/pathway-form.js`, `test/pathway-form.test.js`. Edit: `CHANGELOG.md`, tracker rows. `index.html` unchanged. No dependency. At most 2 `DECISIONS.md` rows (ED-162: element range `=<version>`; ED-163: placeholder stage).

## Tests (at most 8 cases; synthetic elements)
1 new form plus two picked elements builds a pathway equal to the hand-written one; 2 the built pathway passes validatePanel (F12) with the two elements in `known`; 3 a second pick of the same element id is refused; 4 `moveItem`, `moveSection`, `removeSection` keep every element item (none lost, none duplicated); 5 `addSectionItem` accepts a known name and refuses an unknown one; 6 round trip: `formFromPathway` then `pathwayFromForm` gives identical bytes, and kept members survive; a non-draft refuses to open; 7 SDK refusal gives a sentence and `where`, no value quoted (hostile text in `scope`); 8 deterministic and frozen, input unchanged.

## Tests to run
The new test, `element-form`, `validate-panel`, then `node --test` and `npm run build:check`. At most 3 breakage checks: drop the one-pick-per-id rule (case 3); let `removeSection` drop its items (case 4); skip `kept` on write-back (case 6). Restore each.

## Size guard
One module of about 120 lines, one test. If the module passes 160 lines, STOP and split sections from elements.

## Safety notes
Composition is by reference, never copy; shared fields are matched by concept key, never label (rule 5). A pathway describes information needed, never treatment (rule 4). All values untrusted, shown only through textContent later (F15). No FHIR (ED-20).

## Context impact
F14a adds contexts to this model; F15 draws it; F16 wires it; F17 (composition) works on built pathways.
