# Chunk E7: analytics `dm.glycaemic-documentation-completeness` (CCIS)

Prototype. Synthetic data only. Not for clinical use.

## What to build
The E5 pattern for the diabetes glycaemic element. One analytics package that answers: "For this case, how many of the two glycaemic concepts (glucose, HbA1c) have at least one recorded value?" It counts documentation only. No value, band, interval or threshold; `parameters: []`.

- Reads `dm.glycaemic-monitoring@0.1.0` (exact pin): fields `glu` (concept `glucose`, quantity, `mg/dL`) and `hba1c` (concept `hba1c`, quantity, `%`).
- Same counting rule as E5 (ED-136, no new decision): a concept counts when its input is `present`, or `conflicting` (several readings count once). Absent, unknown, not-collected, not-applicable and entered-in-error never count and are never zero or normal.
- One output `documentedCount`: value, integer, unit `1`, states `['indeterminate']`, carries `warnings`, `limitations`, `missingDataNotes`. Result 0, 1 or 2.
- Standard `0.2.0`, operator set `ccis-core-ops` `0.2.0`, status `draft`. Whitelist operators only (`count`, `or`, `is-present`, `state-of`, `eq`). Interpretation forbids reading the count as quality or timeliness of care, or as an alert or order.
- Package id `dm.glycaemic-documentation-completeness` (stable: E12 and E13 list it).

## Files to read (5 at most, ranges only)
- `ccis/examples/ecosystem/core.vitals-documentation-completeness.analytics.json` (copy the shape; replace elements, inputs, texts).
- `test/ccis-vitals-completeness.test.js` (copy the 8-case pattern; replace pins and fixtures).
- `ccis/fixtures/ecosystem/vitals-completeness/cases.json` (copy the fixture shape).
- `ccis/examples/ecosystem/dm.glycaemic-monitoring.element.json` (`fields[].key`, `units`).
- `ccis-bind.js` lines 99 to 130 (what the binder now reads; E5a).

## Files to create
- `ccis/examples/ecosystem/dm.glycaemic-documentation-completeness.analytics.json`: generate through the SDK `analytics()` and write the sorted output, as in E5 (a scratch generator script is not delivered).
- `ccis/fixtures/ecosystem/dm-glycaemic-completeness/cases.json`: hand-calculated. Through the binder: none recorded 0; both entered-in-error 0; glucose explicit `not-collected` and HbA1c `unknown` 0; one glucose record `mg/dL` 1; two HbA1c records 1; both present with declared units 2. Through supplied inputs: present + absent 1; conflicting + present 2.
- `test/ccis-dm-glycaemic-completeness.test.js`, at most 8 cases, the E5 list: validates with the element known and every layer passed; canonical bytes, pinned checksum, SDK route identical; exact pin and two inputs matching the element; no parameter, conversion or number in the tree and whitelisted operators only; fixtures through the binder; fixtures through supplied inputs; a unit not declared (glucose in `mmol/L`) is refused `B-004` as a whole run (pinned, see below); plain text and the quality-of-care prohibition.
- Mirror row `ECO-E7` in `CCIS_TASK_TRACKER.md`; Studio tracker row E7.

## Open point (probe first)
The binder refuses a record whose unit is not declared (`B-004`), and one refusal stops the whole run, so a glucose record in `mmol/L` gives no count at all (never a zero). Do not change the binder. Pin the behaviour in one test case, say it in the package `limitations`, and add one `ED-` row (next free after ED-140). Conversion belongs to a later row.

## Tests to run
`node --test test/ccis-dm-glycaemic-completeness.test.js test/ccis-vitals-completeness.test.js test/ccis-bind-numbers.test.js` and the ecosystem tests. Node 22 or newer; `npm ci` first if `jsdom` is missing. At most 3 breakage checks (count an unknown as documented, drop a pin, change an expected count; each must fail, then restore).

## Size guard
1 JSON, 1 fixture file, 1 test, no module, no binder or `index.html` change, no dependency. If more is needed, split.

## Safety notes
Synthetic fixtures, labelled as such. No clinical wording beyond concept names already in the element. Content stays `draft` pending the clinician review in ED-2.

## Context impact
E9 (CKD completeness) copies this package's shape. E12 lists it in the `dm` and `dm-ckd` pathway packages and E13 builds it into the market.
