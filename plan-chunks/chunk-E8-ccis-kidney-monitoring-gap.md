# Chunk E8: analytics `ckd.kidney-function-monitoring-gap` (CCIS)

Prototype. Synthetic data only. Not for clinical use.

## What to build
The E6 pattern (`dm.glycaemic-monitoring-gap`, DONE) for the CKD kidney-function element. For each of eGFR, creatinine and albumin-creatinine ratio: how long before the evaluation time the latest record was made, and, only if a local clinician enables an interval, whether that is longer than the interval. Descriptive only: no stage, band, value reading or recommendation. Interval parameters ship disabled with no value (ED-2, standing rule 3).

- Reads `ckd.kidney-function@0.1.0` (exact pin; do not read `ckd.core`): `egfr` (quantity, `mL/min/{1.73_m2}`), `creat` (quantity, `mg/dL`), `uacr` (quantity, `mg/g`). All three `pick: latest`, `onMissing: indeterminate`. The time is each record's `effective` time (ED-143). No element change.
- Parameters (kind `duration`, units `min`, `enabledByDefault: false`, `suppliedBy` a local clinician, allowedRange 0 to 525600 as a technical bound only): `egfrInterval`, `creatInterval`, `uacrInterval`. Three, because the tests have separate cadences.
- Six outputs, standard `0.2.0`, operator set `ccis-core-ops` `0.2.0`, status `draft`, carries warnings, limitations, missingDataNotes:
  - `sinceEgfr`, `sinceCreat`, `sinceUacr`: value, quantity, unit `min`, states `indeterminate`, `conflict`; `if(gt(record-time, evaluation-time), 'conflict', time-diff(record-time, evaluation-time))`.
  - `egfrGap`, `creatGap`, `uacrGap`: classification, labels `within-interval`, `beyond-interval`, states `parameter-not-enabled`, `indeterminate`, `conflict`; same tree as E6: parameter not enabled first, then future-dated `conflict`, then strictly greater is beyond, equal is within.
- Rules are exactly ED-145 (no new decision unless a departure appears): missing, unknown, not-collected, a tie or an unreadable time gives `indeterminate`, never zero or within. A unit the element does not declare (creatinine in `umol/L`) refuses the whole run `B-004`, stated in `limitations`.
- Package id `ckd.kidney-function-monitoring-gap` (stable: E12 and E13 list it). Interpretation forbids reading any output as kidney status or stage, a due date, a quality or timeliness measure, a statement that a test is needed, an alert or an order.

## Files to read (5 at most, ranges only)
`ccis/examples/ecosystem/dm.glycaemic-monitoring-gap.analytics.json` (copy the shape: `parameters`, `outputs`, texts); `test/ccis-dm-glycaemic-monitoring-gap.test.js` (copy the 8-case pattern); `ccis/fixtures/ecosystem/dm-glycaemic-monitoring-gap/cases.json` (fixture shape); `ccis/examples/ecosystem/ckd.kidney-function.element.json` (`fields[].key`, `units`); `ccis/examples/ecosystem/ckd.kidney-function-completeness.analytics.json` (`context`, `population`, `provenance` only).

## Files to create
- `ccis/examples/ecosystem/ckd.kidney-function-monitoring-gap.analytics.json`, generated through the SDK and written sorted, as in E6 (the scratch generator is not delivered).
- `ccis/fixtures/ecosystem/ckd-kidney-monitoring-gap/cases.json`, hand-calculated, evaluation time `2026-03-02T12:00:00Z`: eGFR latest `2026-03-01T12:00Z` is 1440 min; creatinine `2026-02-01T12:00Z` is 29 days, 41760 min; uACR `2025-12-02T12:00Z` is 90 days (31 + 31 + 28), 129600 min. Same 12 case names as E6 (defaults, equal is within, one minute short, offset time, latest of two, tie, unreadable time, entered-in-error ignored, future-dated, none recorded with and without intervals, not-collected), plus `undeclaredUnit`. Test intervals are labelled synthetic, not clinical.
- `test/ccis-ckd-kidney-monitoring-gap.test.js`, at most 8 cases, the E6 list with three concepts.
- Mirror row `ECO-E8` in `CCIS_TASK_TRACKER.md`; Studio tracker row E8.

## Tests to run
The new test, `ccis-dm-glycaemic-monitoring-gap`, `ccis-ckd-kidney-completeness`, `ccis-latest-record`, `ccis-latest-record-bind`, `ccis-bind-numbers`, and the ecosystem and market tests. At most 3 breakage checks (strict `>` to `>=`, pick the earliest, drop a pin); each must fail, then restore.

## Size guard
1 JSON (about 16 KB), 1 fixture file, 1 test; no module, binder, SDK or `index.html` change, no dependency. If the tree does not fit, split: E8x for the three elapsed outputs, E8y for the three gap outputs.

## Safety notes
Synthetic fixtures. Nothing proposes an interval. Content stays `draft` pending ED-2.

## Context impact
E10 (paired window across DM and CKD) is the last of this family. Then E12 lists these packages in the pathway packages and E13 builds them into the market.
