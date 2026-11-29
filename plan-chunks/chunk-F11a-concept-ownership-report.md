# Chunk F11a: concept ownership report (Studio repo)

Prototype. Synthetic data only. Not for clinical use.

## Why this row exists
Each concept has exactly one owner element; any other element that uses it references the owner (rule 5, ED-12). Authors need to see, for every concept, who owns it and who uses it, and to be warned before they make a second owner. The vendored CCIS code already does the counting (`conceptOwners`, row B2a). F11a adds the Studio side: collect the elements, shape a report, warn on a candidate element, draw a table. Model and view together; wiring is F13 (validate panel). No new dependency.

## What to build (1 module, 1 test, not wired)
`src/concept-report.js` (about 120 lines):
- `elementsFrom({ catalogue, workspace })`: the `contextual-element` artefacts of the loaded catalogue (`listByType`, `artefactOf`) and of the workspace (`listArtefacts`, `getArtefact`), keyed `id@version`; the workspace copy wins at the same key. Either source may be `null`. Other artefact types are ignored.
- `ownershipReport(artefacts)`: the vendored `conceptOwners` rows, each with `flags` from `second-owner` (two or more owner elements), `needs-owner` (users, no owner) and `different-keys` (more than one field key; information only, an owner `bpSys` with a user `sbp` is normal), plus `summary { concepts, secondOwner, needsOwner }`. Frozen output, input untouched. Highest version per element id counts, as in CCIS.
- `secondOwnerWarnings(artefacts, candidate)`: `candidate` is a built element. Take every other element with a different id, add the candidate, run `conceptOwners`. For each concept the candidate owns (a field with `concept`, no `ownedBy`) that another element already owns, give one fixed sentence: "Concept <code> is already owned by <element>.<key>. Make this field a user of it, or choose another concept." Ids, keys and codes only. Two owner fields in the same element are not a second owner; the candidate's own older versions are ignored.
- `renderOwnershipReport(document, report)`: a table (Concept, Owner, Users, Field keys, Flags) built with the vendored `makeDom`, text only; flags written as words. Empty report: "No element in the workspace or the catalogue carries a concept." A note says different keys are information, not an error. `renderWarnings(document, warnings)`: a list, text only.

## Files to read (5 at most)
This tracker; `plan-chunks/01-core.md`; `vendor/ccis/ccis-concept-owners.js` lines 1 to 20 and 32 to 51; `src/catalogue.js` lines 32 to 53; `src/workspace.js` lines 75 to 83.

## Files to change
New: `src/concept-report.js`, `test/concept-report.test.js`. Edit: `CHANGELOG.md`, tracker row. `index.html`, template and CSS unchanged. At most 1 `DECISIONS.md` row (ED-160: workspace wins at the same key; different keys are information).

## Tests (at most 8 cases; pure for the model, jsdom for the view; synthetic elements built with the SDK `element()` as in `wire-concepts.test.js`)
1 `elementsFrom` merges catalogue and workspace, the workspace copy wins at the same key, non-elements and `null` sources are skipped; 2 one owner and one user give status ok and no flags; 3 two owner elements give `second-owner` with both listed; 4 users only give `needs-owner`; 5 different keys give `different-keys` only, and two owner fields in one element are not a second owner; 6 `secondOwnerWarnings`: a second owner gets the sentence, a new version of the same element, a user field and a concept with no owner get none; 7 the view draws a table as text, hostile ids and keys stay text, empty message, warnings list; 8 the report is deterministic (same bytes twice), frozen, and inputs are unchanged.

## Tests to run
The new test, `catalogue`, `workspace`, `concept-picker`, then `node --test` and `npm run build:check` (index.html must stay equal). At most 3 breakage checks: count two owner fields of one element as a second owner (case 5); do not exclude the candidate's own older versions (case 6); let the catalogue win over the workspace (case 1). Restore each.

## Size guard
One module, one test. If the module passes about 130 lines, STOP and move the view to `src/concept-report-view.js`.

## Safety notes
Element text is untrusted (rule 9): textContent only. Ownership is never inferred from a label or a key (rule 5). No number, band or threshold is shown. All content is synthetic until a clinician owner reviews it (ED-2). No FHIR (ED-20).

## Context impact
F13 wires the report beside the validate panel and calls `secondOwnerWarnings` on `built`. F17 reuses the owner rows for the composition conflict report. A later row can add a one-click "make this field a user" once the picker knows `ownedBy`.
