# Chunk F14a: pathway contexts in the composer model (Studio repo)

Prototype. Synthetic data only. Not for clinical use.

## Why this row exists
A pathway may carry `contexts`: grouping labels that say which elements belong to which condition (for example diabetes, ckd). The EMR uses them to show or hide parts of the form. F14 keeps them untouched in `kept.root`; the author cannot edit them. F14a makes contexts part of the form and lets the author set them, with the CCIS agreement rule in view (V5-047). Grouping labels only: no clinical logic, no number (rule 3, rule 4). No view yet (F15), nothing stored, no clock, no network.

## What exists
`src/pathway-form.js` (F14, 117 lines): `newPathwayForm`, `formFromPathway`, `pathwayFromForm`, `setText`, `setExclusions`, `pickElement`, `removeElement`, `PATHWAY_FORM_REFUSALS` (P-001 to P-006). SDK `contexts`: list min 1 of `{ id, label, elements (min 1 artefact ids) }`. Validator layer 5: V5-044 a listed element must be in the pathway, V5-045 context ids unique, V5-046 id must be in `KNOWN_CONTEXTS` (`ccis-validator-concept.js` line 7: diabetes, ckd, hypertension), V5-047 if an element's fields carry context tags, the pathway must list it under exactly those tags.

## What to build (1 new module, small edit, 1 test)
Edit `src/pathway-form.js` (about 8 lines): `contexts: []` in the form; `formFromPathway` takes `x.contexts ?? []` and omits `contexts` from `kept.root`; `pathwayFromForm` writes `contexts` when the list is not empty; `removeElement` also removes the id from every context and drops a context left with no element; two sentences added: `P-007` "That is not a known context tag.", `P-008` "That context is already in the pathway."
New `src/pathway-contexts.js`, pure, frozen values (about 60 lines):
- `elementTags(element)`: sorted unique tags from the field `contexts` of a built element (same reading as the validator's `tagsOf`, including `modules`).
- `addContext(form, tag)`: tag must be in `KNOWN_CONTEXTS` (P-007), once per tag (P-008); label starts as the tag text, `elements []`.
- `setContextLabel(form, index, value)`, `setContextElement(form, index, elementId, on)` (the element must be in `form.elements`, else P-003; order follows `form.elements`), `removeContext(form, index)`.
- `contextReport(form, artefacts)`: one row per picked element: `{ element, tags, listedUnder, agrees }`; `agrees` is false only when both lists are non-empty and differ (the V5-047 rule). Elements not in `artefacts` get `tags: null` and `agrees: null`.
- `proposeContexts(form, artefacts)`: additive only: for each tag found on a picked element, adds the context if missing and puts the element under it; never removes or renames; returns the new form.

## Files to read (5 at most)
This tracker; `plan-chunks/01-core.md`; `src/pathway-form.js`; `vendor/ccis/ccis-validator-contexts.js` lines 17 to 55 (already read in planning); `test/pathway-form.test.js` lines 1 to 20 (element helper).

## Files to change
New: `src/pathway-contexts.js`, `test/pathway-contexts.test.js`. Edit: `src/pathway-form.js`, `CHANGELOG.md`, tracker rows. `index.html` unchanged. No dependency. At most 1 `DECISIONS.md` row (ED-164: label defaults to the tag text; proposals are additive).

## Tests (at most 8 cases; elements built with the SDK `element()` and field `contexts`)
1 `addContext` accepts a known tag, refuses an unknown one and a repeat; 2 `setContextLabel` and `setContextElement` work, refuse an element not in the pathway, keep `form.elements` order; 3 `removeContext` and `removeElement` (contexts cleaned, empty context dropped); 4 a pathway with contexts built and validated with `validatePanel` passes all eight layers; the same pathway with an element listed under the wrong tag fails V5-047; 5 round trip with contexts and an `x-` member on a context gives identical bytes (old F14 tests stay green); 6 `contextReport` rows, including `agrees: false` and `null`; 7 `proposeContexts` is additive, deterministic, leaves a hand-made context untouched; 8 frozen, input unchanged, no value quoted in refusals.

## Tests to run
The new test, `pathway-form`, `validate-panel`, then `node --test` and `npm run build:check`. At most 3 breakage checks: allow an unknown tag (case 1); keep contexts in `kept.root` as before (case 5); let `proposeContexts` replace existing contexts (case 7). Restore each.

## Size guard
New module about 60 lines, edit about 8 lines, one test. If the new module passes 90 lines, STOP and split the report and proposals into F14c.

## Safety notes
Contexts are labels for grouping, not a rule or a diagnosis. Proposals come only from tags already on the element fields; nothing is guessed from names or labels (rule 5). Refusal sentences name no value. No FHIR (ED-20).

## Context impact
F14b edits sections in the same form; F15 draws sections and contexts together and shows the report; F16 wires them.
