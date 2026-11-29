# Chunk F20: analytics attach model (Studio repo)

Prototype. Synthetic data only. Not for clinical use.

## Why this row exists
A pathway may list analytics packages (`analytics`: `{ ref, requirement }`, requirement `required` or `optional`). Today the composer keeps this list untouched in `kept.root` (F14), and only composition carries it (F17a, ED-148/149). F20 lets the author attach and detach a published analytics package on a pathway form and see, with no patient data, whether the pathway and package fit (CCIS static compatibility, E1, ED-130). A static result is never permission to run. No view (F21), nothing stored, no clock, no network.

## What exists
`src/pathway-form.js` (F14): form, `formFromPathway`, `pathwayFromForm`, refusals `P-001` to `P-008`. Elements are referenced as `{ id, range }`, range a bare version (ED-163); analytics use the same shape (`ref` pinned to `analytics-package`). `vendor/ccis/ccis-compat.js`: `resolveStaticCompat({ pathway, held, runtime, request })` returns `ccis-compatibility-static/1` with one entry for the pathway and one per package (`outcome`, `outcomeLabel`, `checks`, `needed`, `requirement`). `held` is a list of `{ manifest, ... }` documents (packages, elements, the pathway).

## What to build (1 new module, small form edit, 1 test)
Edit `src/pathway-form.js` (about 6 lines): form gets `analytics: []`; `formFromPathway` reads `x.analytics ?? []` as `{ id, range, requirement, kept }` and omits `analytics` from `kept.root`; `pathwayFromForm` writes `analytics` only when not empty. Add refusals `P-009` "That analytics package is already attached." and `P-010` "That is not an analytics package."
New `src/analytics-attach.js`, pure, frozen values (about 80 lines):
- `attachAnalytics(form, doc, requirement)`: `doc` is a held document; its manifest type must be `analytics-package` (P-010); once per id (P-009); requirement `optional` unless `required` is given; range is the document's version.
- `setRequirement(form, id, requirement)`, `detachAnalytics(form, id)`.
- `attachReport(form, held, runtime)`: builds the pathway with `pathwayFromForm`; if that throws a form refusal, returns `{ ok: false, refusal }`. Otherwise runs `resolveStaticCompat` with the pathway added to `held`, and returns `{ ok: true, form: result.resultForm, pathway: outcome row, packages: [{ id, requirement, outcome, outcomeLabel, needed, blocks }] }`. `blocks` is true only for a `required` package whose outcome is not compatible; an optional package that is not compatible is a note, not a block. Data readiness shows `not-assessed` (never "ready").

## Files to read (5 at most)
This tracker; `plan-chunks/01-core.md`; `src/pathway-form.js`; `vendor/ccis/ccis-compat.js` lines 21 to 30 and 224 to 238 (outcome names, `runtimeProblem`: read the exact `runtime` shape here before coding); `test/pathway-form.test.js` lines 1 to 20.

## Files to change
New: `src/analytics-attach.js`, `test/analytics-attach.test.js`. Edit: `src/pathway-form.js`, `CHANGELOG.md`, tracker row. `index.html` unchanged (not wired until F22). No dependency. At most 1 `DECISIONS.md` row (ED-168: range is the package version; optional is the default; only a required package can block).

## Tests (at most 8 cases; package built with the SDK `analytics()`, element with `element()`)
1 attach a package: refuses a non-package (P-010) and a repeat (P-009), default optional; 2 `setRequirement` and `detachAnalytics`; 3 form round trip with analytics gives identical bytes, `x-` member on an item kept, old F14 tests stay green; 4 `attachReport` with a held, matching package gives a compatible entry and `blocks: false`; 5 required package not held gives `blocks: true`, same package optional gives `blocks: false`; 6 an invalid form returns `{ ok: false }` without throwing; 7 result says data readiness `not-assessed` and carries no patient value; 8 frozen, input unchanged, no value quoted in refusals.

## Tests to run
The new test, `pathway-form`, `pathway-composer`, then `node --test` and `npm run build:check`. At most 3 breakage checks: let a non-package attach (case 1); let an optional package block (case 5); keep `analytics` in `kept.root` as well (case 3). Restore each.

## Size guard
Module about 80 lines, form edit about 6 lines, one test. If the module passes 100 lines, STOP and split `attachReport` into F20a.

## Safety notes
Compatibility is static: it says the pieces fit, not that a result is valid or may run (rule 4). Matching is by id and version only, never by similar name (rule 5). Refusals name no value. Package text is untrusted and not shown here (rule 9). No FHIR (ED-20).

## Context impact
F21 draws the attached list and the report; F22 wires it into the composer and can pass the catalogue as `held`. F27 (publish bundle) reads the attached analytics.
