# Chunk E9: analytics `ckd.kidney-function-completeness` (CCIS)

Prototype. Synthetic data only. Not for clinical use.

## What to build
The E7 pattern for the CKD kidney-function element. One analytics package that answers: "For this case, how many of the three kidney-function concepts (eGFR, creatinine, albumin-creatinine ratio) have at least one recorded value?" It counts documentation only. No value, stage, band, interval or threshold; `parameters: []`.

- Reads `ckd.kidney-function@0.1.0` (exact pin): fields `egfr` (concept `egfr`, quantity, `mL/min/{1.73_m2}`), `creat` (concept `creatinine`, quantity, `mg/dL`), `uacr` (concept `albumin-creatinine-ratio`, quantity, `mg/g`). The element has no `ckdStage` or any value-derived field; do not read `ckd.core`.
- Same counting rule as E5 and E7 (ED-136 and ED-141, no new decision): a concept counts when its input is `present` or `conflicting` (several readings count once). Absent, unknown, not-collected, not-applicable and entered-in-error never count and are never zero or normal. A record with an undeclared unit refuses the whole run (`B-004`), stated in `limitations`.
- One output `documentedCount`: value, integer, unit `1`, states `['indeterminate']`, carries `warnings`, `limitations`, `missingDataNotes`. Result 0 to 3.
- Standard `0.2.0`, operator set `ccis-core-ops` `0.2.0`, status `draft`. Whitelist operators only. Interpretation forbids reading the count as kidney status, quality or timeliness of care, or as an alert or order.
- Package id `ckd.kidney-function-completeness` (stable: E12 and E13 list it).

## Files to read (5 at most)
- `ccis/examples/ecosystem/dm.glycaemic-documentation-completeness.analytics.json` (shape to copy).
- `test/ccis-dm-glycaemic-completeness.test.js` (8-case pattern to copy).
- `ccis/fixtures/ecosystem/dm-glycaemic-completeness/cases.json` (fixture shape).
- `ccis/examples/ecosystem/ckd.kidney-function.element.json` (`fields[].key`, `units`).
- `ccis-bind.js` lines 99 to 130 only if a case surprises.

## Files to create
- `ccis/examples/ecosystem/ckd.kidney-function-completeness.analytics.json`: generate through the SDK `analytics()` as in E7 (scratch generator not delivered).
- `ccis/fixtures/ecosystem/ckd-kidney-completeness/cases.json`, hand-calculated. Through the binder: none 0; all three entered-in-error 0; creatinine `not-collected` and eGFR `unknown` 0; one creatinine `mg/dL` 1; two eGFR records 1; all three present with declared units 3. Through supplied inputs: present, absent, present 2; conflicting, conflicting, absent 2. Undeclared unit: creatinine in `umol/L` gives `B-004`, no count.
- `test/ccis-ckd-kidney-completeness.test.js`, at most 8 cases, the E7 list with these pins.
- Mirror row `ECO-E9` in `CCIS_TASK_TRACKER.md`; Studio tracker row E9.

## Open point (probe first)
The eGFR unit `mL/min/{1.73_m2}` contains braces and slashes. Check the SDK and validator accept it as an input unit and that it survives canonical JSON; the unit-table warning is expected. If a layer rejects it, STOP and report; do not change the element (it is published content) or any module.

## Tests to run
`node --test test/ccis-ckd-kidney-completeness.test.js test/ccis-dm-glycaemic-completeness.test.js test/ccis-vitals-completeness.test.js test/ccis-bind-numbers.test.js` and the ecosystem tests; `npm ci` first if `jsdom` is missing. At most 3 breakage checks (count an unknown as documented, drop a pin, change an expected count; each must fail, then restore).

## Size guard
1 JSON, 1 fixture file, 1 test, no module, no binder or `index.html` change, no dependency. At most 1 new `ED-` row (next free after ED-141).

## Safety notes
Synthetic fixtures. No stage, no eGFR band, no threshold, no clinical wording beyond concept names in the element. Stays `draft` pending the clinician review in ED-2.

## Context impact
E12 lists it in the `ckd` and `dm-ckd` pathway packages and E13 builds it into the market. E8 (monitoring gap) stays `BLOCKED` on ED-140.
