# Chunk F26a: rule edit state (Studio repo)

Prototype. Synthetic data only. Not for clinical use.

## Why this row exists
F26 (wire the rule builder and tester) is over the size guard: it needs an event-to-model mapper, a mount module for four views plus buttons, and page edits with a rebuild and a built-page test. It is split the way F16 was: **F26a** pure state (this row), **F26b** the rule builder mount in jsdom (not on the page), **F26c** put it on the page and rebuild. F26a has no DOM and `index.html` is unchanged.

## What exists
Views F24a, F24b, F24c and F25b report edits through `onEdit` and apply nothing. Model: `src/rule-form.js` (`setText`, `addPathway(form, doc)`, `removePathway(form, id)`, `addInput`, `setInput(form, i, name, value)`, `removeInput`, `addParameter`, `setParameter`, `removeParameter`, `formFromRulePack`), `src/rule-form-rules.js` (`addRule(form, kind, inputIds)`, `setRule`, `setRuleInputs`, `removeRule`), `src/rule-form-tests.js` (`addTest(form, ruleId)`, `setTest`, `setTestEnables(form, i, ids)`, `removeTest`, `testCoverage`). Each returns `{ ok: true, form }` or `{ ok: false, code, sentence, form }`. Pattern to copy: `src/pathway-state.js` (F16a, 78 lines): `applyPathwayEdit` returns `{ ok, form, redraw, code?, sentence? }`; `latestElements` picks the highest version per id (works on any artefact with a manifest); `openPathwayFromCatalogue`.

## What to build (1 module, 1 test)
New `src/rule-state.js`, pure, about 75 lines:
- `applyRuleEdit(form, edit, pathways)` returns `{ ok, form, redraw, where, code?, sentence? }`. `pathways` is a list of built pathways. Maps view events to model calls: `text`, `add-pathway` (the highest version of that id in `pathways`; refused with R-004 if the id is not there), `remove-pathway`, `add-input`, `input`, `remove-input`, `add-parameter`, `parameter`, `remove-parameter`, `add-rule` (`ruleKind`, `inputs`), `rule`, `rule-inputs`, `remove-rule`, `add-test` (`rule`), `test`, `test-enables` (`parameters`), `remove-test`. An unknown kind is refused with R-003 and its fixed sentence.
- `where` for errors: `text.<name>`, `inputs.<index>`, `parameters.<index>`, `rules.<index>`, `tests.<index>`, `scope` for pathway edits, `form` for every add and for refusals with no position, so F24 views can show it.
- `redraw` is false for free-text edits (`text`; `input` and `parameter` with name `id`, `concept`, `element`, `label`, `suppliedBy` or `units`; `rule` with name `id` or `template`; `test` with name `id` or `fixture`) and true for every other accepted edit (selects, add, remove, enables), so typing keeps focus.
- `availablePathways(form, pathways)`: `[{ id, version }]` of `latestElements(pathways)`, sorted by id, with ids already in scope left out.
- `openRuleFormFromCatalogue(catalogue, key)`: like `openPathwayFromCatalogue` with `formFromRulePack`; `{ ok: false }` when the key is not a rule pack.
- A refused edit never changes the form it was given.

## Files to read (5 at most)
This tracker; `plan-chunks/01-core.md`; `src/pathway-state.js` (all, 78 lines); `src/rule-form.js` lines 108 to 124; `test/rule-form-tests-view.test.js` lines 1 to 30 (a ready SPEC).

## Files to change
New: `src/rule-state.js`, `test/rule-state.test.js`. Edit: `CHANGELOG.md`, tracker rows (F26 becomes SPLIT; add F26a, F26b, F26c), `DECISIONS.md` (ED-178: the F26 split and the `where` and `redraw` rules). `index.html` unchanged. No dependency.

## Tests (at most 8 cases; no DOM)
1 free-text edits (text, input id, parameter units, rule template, test fixture) apply with `redraw` false; 2 selects, adds, removes and enables apply with `redraw` true; 3 add-pathway picks the highest of two versions, refuses an unknown id and a repeat (R-004 and `scope`); 4 every input, parameter, rule and test event reaches its model call (one assertion each on the returned form); 5 a refusal keeps code and sentence, returns the unchanged form and the right `where` (`rules.0`, `tests.1`, `form`); 6 an unknown kind is refused with R-003 and a non-draft form refuses every kind; 7 `availablePathways` leaves out scoped ids, sorts by id and compares versions as dotted numbers; 8 `openRuleFormFromCatalogue` opens a rule pack, returns `{ ok: false }` for a pathway key and a missing catalogue, and no edit changes its input form (deep equal).

## Tests to run
New test, `rule-form`, `rule-form-rules`, `rule-form-tests`, then `node --test` and `npm run build:check`. At most 3 breakage checks: `redraw` true for text (case 1); pick the first pathway version instead of the highest (case 3); mutate the given form on a refusal (case 8). Restore each.

## Size guard
About 75 lines. If it passes 110, STOP and move the open and available helpers to F26a1.

## Safety notes
Pure; no clock, network, randomness or storage. Text is untrusted and only passed to the model (rule 9). No parameter value, threshold or enabled state can be set (rule 3). No FHIR (ED-20).

## Context impact
F26b mounts F24a, F24b, F24c and F25b over this state with New, Open, Build, Check and Save buttons (as F16b did); F26c puts it on the page.
