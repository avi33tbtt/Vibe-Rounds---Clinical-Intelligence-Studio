# Chunk F22: wire analytics attach into the composer (Studio repo)

Prototype. Synthetic data only. Not for clinical use.

## Why this row exists
F20 (model) and F21 (view) are done but not on the page. F22 puts the attach view under the pathway composer: the author attaches a published analytics package, sets required or optional, detaches, and after Build sees the static compatibility report. Nothing is stored, sent or run. Static only (ED-130): a fit, never permission to run.

## What exists
`src/pathway-composer.js` (F16b, 95 lines): three views in `views`, `redrawAll`, `onEdit` to `applyPathwayEdit`, Build and Check; `partOf(e)` sends build errors to a view by `where`. `src/pathway-state.js` (F16a, 72 lines): `applyPathwayEdit(form, edit, elements)`, `latestElements` (generic over `manifest.id`), `availableFor`. `src/concept-report.js` lines 15 to 26: `elementsFrom({ catalogue, workspace })`. F20: `attachAnalytics`, `setRequirement`, `detachAnalytics`, `attachReport(form, held, runtime)`. F21: `mountAnalyticsAttach` with `{ setForm(form, { available, report }), showErrors, clear }`. `vendor/ccis/ccis-exec.js` lines 26 and 27: `ENGINE`, `OPERATOR_SET`.

## What to build (1 new module, small edits, 1 test)
New `src/analytics-sources.js`, pure (about 25 lines): `packagesFrom({ catalogue, workspace })` (same reading as `elementsFrom`, type `analytics-package`) and `STUDIO_RUNTIME`, the runtime description for the static check, built from `ENGINE`, `OPERATOR_SET` and `STANDARD_VERSION` majors (read `runtimeProblem`, `ccis-compat.js` lines 230 to 238, for the shape; `limits` are the executor's own defaults, read from `ccis-exec.js` at build time and named in ED-169).
Edit `src/pathway-state.js` (about 6 lines): `applyPathwayEdit(form, edit, elements, packages = [])`; kinds `attach` (latest package by id, else P-011), `requirement`, `detach` call the F20 functions; they redraw.
Edit `src/pathway-composer.js` (about 14 lines): a fourth root and `mountAnalyticsAttach`; `redrawAll` passes `available: availableFor(form, packages)` and `report` (null until Build); `partOf` sends `analytics` errors to the fourth view; Build, when it succeeds, computes `attachReport(form, [...elements(), ...packages()], STUDIO_RUNTIME)` and redraws that view; any edit or New or Open clears the report. Stop and split if `pathway-composer.js` passes 115 lines.
No template or CSS change expected (the view reuses `muted` and `error`); confirm in the built page. Rebuild `index.html`.

## Files to read (5 at most)
This tracker; `plan-chunks/01-core.md`; `src/pathway-composer.js`; `src/pathway-state.js`; `test/wire-composer.test.js` lines 1 to 40 (setup).

## Files to change
New: `src/analytics-sources.js`, `test/wire-analytics.test.js`. Edit: the two files above, `index.html` (rebuilt), `CHANGELOG.md`, tracker row, `DECISIONS.md` (ED-169: runtime description and defaults; report only after Build). Older tests whose control counts now see the new selects and buttons are scoped to their own area and named in the notes (as ED-139). No dependency.

## Tests (at most 8 cases)
1 `packagesFrom` reads catalogue and workspace, ignores other types; 2 `applyPathwayEdit` attach, requirement, detach, unknown package refused with P-011; 3 `STUDIO_RUNTIME` passes the compat runtime check (a static report on a fitting pair is `compatible`); 4 mounted composer (jsdom, workspace holds an element and a package): Attach adds a row, form updated; 5 Build after Attach shows the report and, for a required package not held, `BLOCKED`; 6 any edit clears the report; Open of a read-only pathway disables the attach controls; 7 build error `analytics` goes to the attach view; 8 built page (`index.html`) contains the attach area and still no storage or network call.

## Tests to run
The new test, `wire-composer`, `pathway-state`, `analytics-attach-view`, then `node --test` and `npm run build:check`. At most 3 breakage checks: report not cleared on edit (case 6); attach takes an old version (case 2); `partOf` ignores `analytics` (case 7). Restore each.

## Size guard
New module about 25 lines, composer +14, state +6, one test. If the composer passes 115 lines, STOP and move the analytics wiring to `src/analytics-mount.js` (F22a).

## Safety notes
The report says the pieces fit, never that a result may run (rule 4). Package text is untrusted: plain text only (rule 9). Attached packages are referenced by id and exact version, never copied (rule 5). No FHIR (ED-20).

## Context impact
F27 (publish bundle) reads the attached analytics from the saved pathway. F29 documents the pull request step.
