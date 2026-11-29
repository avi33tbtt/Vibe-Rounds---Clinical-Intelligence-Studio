# Chunk F16a: pathway edit state (Studio repo)

Prototype. Synthetic data only. Not for clinical use.

## Why this row exists
F16 (wire the composer) is over the size guard: it needs an event-to-model mapper, a mount module for three views plus buttons, and page edits with a rebuild and a built-page test. It is split: F16a pure state (this row), F16b the composer mount in jsdom (not on the page), F16c put it on the page and rebuild. F16a has no DOM, no page change, `index.html` unchanged.

## What exists
Views F15a, F15b and F15c report edits through `onEdit` and apply nothing. Model: `src/pathway-form.js` (F14), `src/pathway-contexts.js` (F14a), `src/pathway-sections.js` (F14b). Pattern: `src/editor-state.js` (F10, 28 lines): `applyEdit(form, edit)` returns `{ ok, form, redraw }` (text edits never redraw, so focus is kept) and `openFromCatalogue(catalogue, key)`. `elementsFrom({ catalogue, workspace })` (`src/concept-report.js` line 15) lists built elements, one per `id@version`, the workspace winning; `artefactOf(catalogue, key)` is in `src/catalogue.js`.

## What to build (1 module, 1 test)
New `src/pathway-state.js`, pure, about 75 lines:
- `applyPathwayEdit(form, edit, elements)` returns `{ ok, form, redraw, code?, sentence? }`. `elements` is a list of built elements. Maps: `text` to `setText`; `exclusions` to `setExclusions`; `add-element` to `pickElement` with the highest version of that id in `elements` (refused with P-003 if the id is not there); `remove-element` to `removeElement`; `rename-section`, `move-section` (index, delta), `remove-section`, `move-item` (from, to), `add-section-item` (index, name), `remove-section-item` (at), `add-section` (id, label) to the F14b functions; `context-label`, `context-element` (index, id, on), `remove-context`, `add-context` (tag) to the F14a functions; `propose` to `proposeContexts(form, elements)` (the highest versions). Unknown kind: `{ ok: false, form, redraw: false }`. A refusal keeps the model's code and sentence.
- `redraw` is false for `text`, `exclusions`, `rename-section` and `context-label` (typing keeps focus); true for every other accepted edit.
- `latestElements(elements)`: one element per id, the highest version; versions compared as dotted numbers, any part that is not a number compares as text; ties keep the later item.
- `availableFor(form, elements)`: `[{ id, version }]` of `latestElements`, sorted by id, for the F15a Add select (the view hides picked ids).
- `openPathwayFromCatalogue(catalogue, key)`: like `openFromCatalogue` but with `formFromPathway`; `{ ok: false }` when the key is not a pathway.

## Files to read (5 at most)
This tracker; `plan-chunks/01-core.md`; `src/editor-state.js`; `src/pathway-form.js` lines 99 to 125; `test/pathway-contexts.test.js` lines 1 to 22 (element builders).

## Files to change
New: `src/pathway-state.js`, `test/pathway-state.test.js`. Edit: `CHANGELOG.md`, tracker rows (F16 becomes SPLIT; add F16a, F16b, F16c; F17, F20 and F23 need F16c). No dependency. At most 1 `DECISIONS.md` row (ED-166: highest version wins when an element is added).

## Tests (at most 8 cases; no DOM)
1 text, exclusions, rename-section and context-label apply with `redraw` false; 2 add-element picks the highest of two versions, refuses an unknown id and a repeat; 3 remove-element also cleans sections and contexts; 4 every section edit (rename, move-section, remove-section, move-item, add-section-item, remove-section-item, add-section) applies with `redraw` true, and a refusal keeps code and sentence; 5 every context edit applies; propose adds a missing context from the element tags; 6 an unknown kind and a null edit are refused without throwing; 7 `latestElements` and `availableFor` (numeric order: `0.10.0` above `0.9.0`; sorted by id); `openPathwayFromCatalogue` on a pathway entry and on an element entry (`ok` false); 8 results frozen, inputs unchanged, no value quoted in refusals.

## Tests to run
The new test, `pathway-form`, `pathway-contexts`, `pathway-sections`, then `node --test` and `npm run build:check`. At most 3 breakage checks: compare versions as text (case 7); pick the first version instead of the highest (case 2); `redraw` true for text (case 1). Restore each.

## Size guard
Module about 75 lines. If it passes 100 lines, STOP and split the catalogue helpers into F16d.

## Safety notes
Ids, labels and names are untrusted; refusals use fixed sentences. Nothing is stored. No FHIR (ED-20).

## Context impact
F16b calls `applyPathwayEdit` from the three views' `onEdit`, passes `availableFor` and `contextReport` to the views, and uses `openPathwayFromCatalogue` for Open.
