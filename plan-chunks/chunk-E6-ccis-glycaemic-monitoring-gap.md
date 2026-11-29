# Chunk E6: analytics `dm.glycaemic-monitoring-gap` (CCIS)

Prototype. Synthetic data only. Not for clinical use.

## What to build
One analytics package, built on E6a and E6b (evaluation time, `pick: latest`, `record-time`). It answers two descriptive questions for one case: how long before the evaluation time was the latest glucose and the latest HbA1c recorded, and is that longer than an interval a local clinician supplies. The interval parameters ship disabled and carry no clinical value (ED-2, standing rule 3). It never says overdue, due or needs testing, and never recommends.

- Reads `dm.glycaemic-monitoring@0.1.0` (exact pin): `glu` (quantity, `mg/dL`) and `hba1c` (quantity, `%`), both `pick: latest`, `onMissing: indeterminate`. No element change: the time comes from each record's `effective` time (ED-143).
- Parameters (kind `duration`, units `min`, `enabledByDefault: false`, `suppliedBy` a local clinician, allowedRange 0 to 525600 as a technical bound only, as in `snake-interval`): `glucoseInterval`, `hba1cInterval`. Two, because the two tests have separate cadences.
- Four outputs, standard `0.2.0`, operator set `ccis-core-ops` `0.2.0`, status `draft`, `carries` warnings, limitations, missingDataNotes:
  - `sinceGlucose`, `sinceHba1c`: value, quantity, unit `min`: `time-diff(record-time(x), evaluation-time)`. States `indeterminate`, `conflict`.
  - `glucoseGap`, `hba1cGap`: classification, labels `within-interval` and `beyond-interval`. States `parameter-not-enabled`, `indeterminate`, `conflict`.
- Rules (guard with `is-present`, as `snake-interval` does; probe how `if` treats an unknown condition before writing the tree): a negative elapsed time (a record dated after the evaluation time) gives `conflict`, never a small or zero number. Parameter not enabled gives `parameter-not-enabled`. Beyond means elapsed strictly greater than the interval; equal is within. Missing, unknown, not-collected, a tie or an unreadable time gives `indeterminate`, never zero or within.
- Package id `dm.glycaemic-monitoring-gap` (stable: E12 and E13 list it). Interpretation forbids reading any output as a due date, a quality measure, an alert or an order.

## Files to read (5 at most, ranges only)
`ccis/examples/ecosystem/dm.glycaemic-documentation-completeness.analytics.json` (shape); `ccis/examples/snake/snake-interval.analytics.json` (`parameters` and the `comparison` tree only); `test/ccis-dm-glycaemic-completeness.test.js` (test pattern); `ccis/fixtures/ecosystem/dm-glycaemic-completeness/cases.json` (fixture shape); `test/ccis-latest-record-bind.test.js` (record builder with `effective`).

## Files to create
- `ccis/examples/ecosystem/dm.glycaemic-monitoring-gap.analytics.json`, generated through the SDK and written sorted, as in E7 (the scratch generator is not delivered).
- `ccis/fixtures/ecosystem/dm-glycaemic-monitoring-gap/cases.json`, hand-calculated, evaluation time `2026-03-02T12:00:00Z`: glucose latest `2026-03-01T12:00Z` is 1440 min; HbA1c latest `2026-02-01T12:00Z` is 29 days, 41760 min. Fixture test intervals (labelled synthetic, not clinical) 1440 and 1439.
- `test/ccis-dm-glycaemic-monitoring-gap.test.js`, at most 8 cases: (1) validates, every layer passed; (2) canonical bytes, pinned checksum, SDK route identical, exact pin, two inputs match the element, both `pick: latest`; (3) parameters disabled, no number or threshold in the definition, whitelisted operators only; (4) no parameters: 1440 and 41760, both gaps `parameter-not-enabled`; (5) interval 1440 gives within, 1439 gives beyond; (6) two glucose records pick the latest; a tie, an unreadable time and no record give `indeterminate`; an entered-in-error record is ignored; a future-dated record gives `conflict`; (7) glucose in `mmol/L` refuses the whole run `B-004` (as ED-141, no new row); (8) plain text and the prohibition wording.
- Mirror row `ECO-E6` in `CCIS_TASK_TRACKER.md`; Studio tracker row E6.

## Tests to run
The new test, `ccis-dm-glycaemic-completeness`, `ccis-latest-record`, `ccis-latest-record-bind`, `ccis-bind-numbers`, and the ecosystem tests. At most 3 breakage checks (strictly greater to greater-or-equal, pick the earliest, drop a pin); each must fail, then restore.

## Size guard
1 JSON, 1 fixture file, 1 test, no module, no binder, SDK or `index.html` change, no dependency. If the tree is too large, split: E6x for the two elapsed outputs, E6y for the two gap outputs. At most 1 new `ED-` row (ED-145): the boundary rule, two parameters and the future-dated `conflict`.

## Safety notes
Synthetic fixtures. The interval is only ever supplied locally and enabled by a clinician; nothing here proposes one. Content stays `draft` pending ED-2.

## Context impact
E8 (CKD) and E10 (paired window) copy this shape. E12 lists the package; E13 builds it into the market.
