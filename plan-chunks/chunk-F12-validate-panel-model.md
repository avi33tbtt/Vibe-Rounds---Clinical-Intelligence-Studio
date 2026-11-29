# Chunk F12: validate panel model (Studio repo)

Prototype. Synthetic data only. Not for clinical use.

## Why this row exists
After "Check and build" an author needs to see what the CCIS checks say about the built element: the eight layers one by one, the diagnostics grouped by rule id, and, when everything passes, the compiled checksum. F12 is the pure model for that. The view and the wiring (with the ownership report from F11a) are F13. Nothing is stored, no clock, no network.

## What exists
Vendored `validateArtefact(doc, { known, strictOwnership, fixtures })` returns `{ outcome, layers, diagnostics }` over `LAYER_NAMES` (syntax, structural, reference-integrity, semantic, graph-and-compatibility, executable-safety, test-verification, governance); each layer has `outcome` (`passed`, `failed`, `not-run` with `reason`). `compileArtefact(doc, options)` validates again, then canonicalises and checksums (`sha256:<hex>`), or refuses with `code` and `reason`. A probe showed a plain draft element passes all eight layers and compiles; a `concept` binding passes without a package in `known`.

## What to build (1 module, 1 test)
`src/validate-panel.js`, pure (about 90 lines):
- `validatePanel(artefact, { known = [], strictOwnership = false } = {})` returns a frozen value:
  - not an object: `{ ok: false, sentence: 'There is no built element to check. Build the element first.' }`.
  - otherwise `{ ok: true, subject {id,type,version}, outcome 'passed' or 'failed', layers: [{ number, name, outcome, reason?, errors, warnings }] (all eight, in order), byRule: [{ ruleId, severity, count, items: [{ path, message, hint }] }] sorted by rule id then severity, summary { errors, warnings }, compile, note }`.
  - `outcome` is `passed` only when the validator says `no-errors-so-far` and all eight layers are `passed`.
  - `compile`: when outcome is `passed`, `compileArtefact(artefact, { known, strictOwnership })` gives `{ ok: true, checksum, bytes (canonical length), warnings [{ ruleId, path }] }`; a refusal gives `{ ok: false, sentence: <the vendored reason> }`. When not passed: `{ ok: false, sentence: 'Nothing was compiled: layer N (name) did not pass.' }` for the first layer that did not pass.
  - `note`: "These are software checks. They say nothing about clinical safety."
- `known` is the list of other parsed artefacts for reference checks; the caller chooses it (F13 passes catalogue and workspace elements, from `elementsFrom` in F11a). The F11 concept package keeps only a reduced list, so the "concept is in the package" check runs only if F13 adds the raw package to `known`.

## Files to read (5 at most)
This tracker; `plan-chunks/01-core.md`; `vendor/ccis/ccis-validator.js` lines 578 to 640; `vendor/ccis/ccis-compile.js` lines 238 to 270; `src/concept-report.js` lines 14 to 26.

## Files to change
New: `src/validate-panel.js`, `test/validate-panel.test.js`. Edit: `CHANGELOG.md`, tracker row. `index.html` unchanged. No dependency. At most 1 `DECISIONS.md` row (ED-161: outcome needs all eight layers; no validation record here).

## Tests (at most 8 cases; synthetic elements through the SDK `element()`)
1 a good draft: all eight layers passed, outcome passed, compile ok, checksum equals `compileArtefact`'s own; 2 deterministic: same input gives the same bytes, output frozen, input unchanged; 3 a broken element (a required member removed) fails layer 2, later layers `not-run` with reasons, the compile sentence names layer 2; 4 diagnostics group by rule id, sorted, with counts and items; 5 `known` is honoured: an `ownedBy` naming a missing owner fails, and passes with the owner in `known`; 6 a second owner in `known` gives a warning that still compiles (warning listed), and `strictOwnership` turns it into a failure; 7 null, a string and an array give the fixed sentence and do not throw; 8 a hostile label never appears in the result (messages name ids, keys and codes only).

## Tests to run
The new test, `element-form`, `concept-report`, then `node --test` and `npm run build:check`. At most 3 breakage checks: call a layer-1-to-5 pass a pass (case 3); leave the rule groups unsorted (case 4); do not pass `known` to the validator (case 5). Restore each.

## Size guard
One module of about 90 lines, one test. If layer 8 (governance) refuses a plain draft in the probe of the build session, STOP and report instead of weakening the rule.

## Safety notes
Diagnostics text comes from the validator and still reaches the page only through `textContent` (F13). Software checks are not clinical validation (rule 4, ED-2). All content synthetic. No FHIR (ED-20).

## Context impact
F13 draws this model beside the F11a report and wires a Check button after Build. F27 reuses the checksum for the publish bundle; the CCIS validation record is built there, not here.
