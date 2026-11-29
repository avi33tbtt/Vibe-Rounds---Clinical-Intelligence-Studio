# Chunk F17: composition model (Studio repo)

Prototype. Synthetic data only. Not for clinical use.

## Why this row exists
Two pathways may use elements that share a concept. CCIS already finds the conflicts (`conflictReport`) and builds a composed element group from the author's owner choices (`composeGroup`, ED-37). F17 is the Studio's pure model around that: pick source pathways, see the report, choose an owner per second-owner concept, get the composed group. The composed pathway (`composePathway`, needs stages and text) is split to new row F17a. No DOM, no page change.

## What exists (vendored, do not edit)
- `vendor/ccis/ccis-compose.js`: `conflictReport(pathways, elements)` returns `{ sharedElements, concepts, blockers }`; concept status `ok`, `second-owner`, `type-conflict`, `unit-conflict`, `possible-duplicate`.
- `vendor/ccis/ccis-compose-group.js`: `composeGroup({ manifest, intent, provenance, pathways, elements, choices })`, `choices[concept] = { element, key }`. Returns `{ ok: false, blockers, report }` or `{ ok, ready, group, bytes, revisions, notes }`. `ready` is false while `revisions` (make-user-of) are open; an owner choice never edits an element.
- Studio: `elementsFrom({ catalogue, workspace })` (`src/concept-report.js`), `artefactOf` (`src/catalogue.js`), `listArtefacts`, `getArtefact` (`src/workspace.js`). Pattern: `src/pathway-form.js` (frozen forms, fixed refusal sentences).

## What to build (1 module, 1 test)
New `src/composition.js`, pure, about 100 lines:
- `newComposition()`: frozen `{ pathways: [], choices: {}, text }`; `text` holds `id name version publisherName purpose setting population rationale origin basis` and `exclusions` (lines).
- `pathwaysFrom({ catalogue, workspace })`: `[{ key, artefact }]` of type `pathway`, workspace winning, sorted by key.
- `setCompositionText(c, name, value)` (known names only); `pickPathway(c, key, available)` and `removePathway(c, key)` (unknown or repeat refused); `chooseOwner(c, concept, element, key)` and `clearChoice(c, concept)`.
- `compose(c, { catalogue, workspace })`: resolves the picked pathways and `elementsFrom`, calls `composeGroup` with `standardVersion` equal to the version the pathway form uses, returns `{ ok, report, blockers, ready, group, bytes, revisions, notes }`, deep-frozen. Fewer than two picked pathways returns a fixed-sentence refusal (`C-001`). Refusals: `{ ok: false, code, sentence, composition }`, no value quoted.
- CCIS blocker messages may quote ids; they are passed on as data, shown only through `textContent` later.

## Files to read (5 at most)
This tracker; `plan-chunks/01-core.md`; `vendor/ccis/ccis-compose-group.js` lines 18 to 40 (input checks); `src/pathway-form.js` lines 1 to 35; `test/pathway-contexts.test.js` lines 1 to 22 (element builders).

## Files to change
New: `src/composition.js`, `test/composition.test.js`. Edit: `CHANGELOG.md`, tracker rows. No dependency. At most 1 `DECISIONS.md` row (ED-167 if a choice is made, for example the refusal for one pathway).

## Tests (at most 8 cases; no DOM)
1 new composition frozen; text setters accept known names only. 2 pickPathway refuses an unknown key and a repeat; removePathway. 3 two pathways sharing one concept under one owner: report status `ok`, group `ready`. 4 two owners of one concept: not ready until `chooseOwner`; after the choice `ready` is false with one `make-user-of` revision; a bad choice is a `bad-choice` blocker. 5 missing text gives a `missing-text` blocker and no group. 6 a good build: members `required` flags, canonical `bytes`, same bytes twice. 7 highest element version used; a missing element is a `missing-element` blocker; one picked pathway is refused (`C-001`). 8 results frozen, inputs unchanged, a hostile id appears only as data.

## Tests to run
The new test, `concept-report`, `catalogue`, `workspace`, then `node --test` and `npm run build:check`. At most 3 breakage checks: ignore `choices` (case 4); pass the first element version instead of the highest (case 7); drop the `C-001` check (case 7). Restore each.

## Size guard
Module about 100 lines. Past 140 lines, STOP and split the text setters into F17b.

## Safety notes
Ids and labels are untrusted. Composition is by reference, never by copy; matching is by concept key, never by label (core rule 5). No clinical text, number or threshold is written. No FHIR (ED-20).

## Context impact
F18 draws the report, choices and result. F17a adds the composed pathway. F19 wires both.
