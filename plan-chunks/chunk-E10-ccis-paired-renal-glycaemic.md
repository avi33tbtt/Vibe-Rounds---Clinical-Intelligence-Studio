# Chunk E10: analytics `dm-ckd.paired-renal-glycaemic-documentation` (CCIS)

Prototype. Synthetic data only. Not for clinical use.

## What to build
The E6 and E8 pattern for one question that crosses DM and CKD: how far apart in time were the latest HbA1c and the latest eGFR recorded, and, only if a local clinician enables a window, whether the two are within it. Descriptive only: no value is read, no stage, no control or kidney status, no recommendation. The window parameter ships disabled with no value (ED-2, standing rule 3).

- Reads two elements by exact pin: `dm.glycaemic-monitoring@0.1.0` field `hba1c` (quantity, `%`) and `ckd.kidney-function@0.1.0` field `egfr` (quantity, `mL/min/{1.73_m2}`). Both inputs `pick: latest`, `onMissing: indeterminate`, time is the record's `effective` time (ED-143). Both elements go in `context` and `manifest.references`. No element change.
- Parameter `pairWindow` (kind `duration`, units `min`, `enabledByDefault: false`, `suppliedBy` a local clinician, allowedRange 0 to 525600 as a technical bound only).
- Two outputs, standard `0.2.0`, operator set `ccis-core-ops` `0.2.0`, status `draft`, carries warnings, limitations, missingDataNotes:
  - `pairSpan`: value, quantity, unit `min`, states `indeterminate`, `conflict`. The gap between the two effective times, always zero or more, order does not matter: `if(gt(t1,t2), time-diff(t2,t1), time-diff(t1,t2))` (check the `time-diff` argument order in `ccis-exec` before writing; no `abs` operator needed). If either time is after the evaluation time the result is `conflict`.
  - `pairWindowCheck`: classification, labels `within-window`, `outside-window`, states `parameter-not-enabled`, `indeterminate`, `conflict`. Order: parameter not enabled first, then future-dated `conflict`, then strictly greater than the window is outside, equal is within.
- Rules follow ED-145 (no new decision unless a departure appears): a missing, unknown, not-collected, tied or unreadable record gives `indeterminate`, never zero or within. An undeclared unit refuses the whole run `B-004`, stated in `limitations`.
- Package id `dm-ckd.paired-renal-glycaemic-documentation` (stable: E12 and E13 list it). Interpretation forbids reading any output as diabetes control, kidney status, a due date, a quality or timeliness measure, a need for a test, an alert or an order.
- First thing to confirm: that one analytics package may read inputs from two elements (the inputs already carry an `element` field). If the validator or binder refuses it, STOP and add a row for the engine change; do not work around it.

## Files to read (5 at most, ranges only)
`ccis/examples/ecosystem/ckd.kidney-function-monitoring-gap.analytics.json` (shape and texts); `test/ccis-ckd-kidney-monitoring-gap.test.js` (the 8-case pattern); `ccis/fixtures/ecosystem/ckd-kidney-monitoring-gap/cases.json` (fixture shape); `ccis/examples/ecosystem/dm-ckd.pathway.json` (`contexts` only); `ccis-exec.js` (`time-diff` only, by `grep -n`).

## Files to create
- `ccis/examples/ecosystem/dm-ckd.paired-renal-glycaemic-documentation.analytics.json`, generated through the SDK and written sorted (the scratch generator is not delivered).
- `ccis/fixtures/ecosystem/dm-ckd-paired-documentation/cases.json`, hand-calculated, evaluation time `2026-03-02T12:00:00Z`. Base pair: HbA1c `2026-02-20T12:00Z`, eGFR `2026-03-01T12:00Z`, span 9 days = 12960 min (8 days to 28 Feb plus 1). Cases: defaults (window disabled, span given), equal is within, one minute short is outside, reversed order gives the same span, same instant gives 0 and is within a window of 0, one record missing, tie or unreadable time, one future-dated is `conflict`, entered-in-error ignored, `undeclaredUnit`. Test windows are labelled synthetic, not clinical.
- `test/ccis-dm-ckd-paired-documentation.test.js`, at most 8 cases.
- Mirror row `ECO-E10` in `CCIS_TASK_TRACKER.md`; Studio tracker row E10.

## Tests to run
The new test, `ccis-ckd-kidney-monitoring-gap`, `ccis-dm-glycaemic-monitoring-gap`, `ccis-latest-record`, `ccis-latest-record-bind`, and the ecosystem and market tests. At most 3 breakage checks (strict `>` to `>=`, drop the future-dated check, drop a pin); each must fail, then restore.

## Size guard
1 JSON (about 8 KB), 1 fixture file, 1 test; no module, binder, SDK or `index.html` change, no dependency. If a two-element package needs an engine change, split it off as E10a and do not half-build.

## Safety notes
Synthetic fixtures. Nothing proposes a window. Content stays `draft` pending ED-2.

## Context impact
After E10, E12 lists the analytics in the `basic-emr`, `dm`, `ckd` and `dm-ckd` packages and E13 builds them into the market.
