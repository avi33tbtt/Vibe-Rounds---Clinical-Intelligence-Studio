# Chunk E5: analytics `core.vitals-documentation-completeness` (CCIS)

Prototype. Synthetic data only. Not for clinical use.

## What to build
One analytics package that answers: "For this case, how many of the six vital-sign concepts have a recorded value?" It counts documentation only. It says nothing about any value, any band or any quality of care. No threshold, no parameter that acts as one (`parameters: []`).

- Reads `core.vitals@0.1.0` (exact pin, as the sample-gap package does), the six fields by concept key: `pulse-rate`, `systolic-pressure`, `diastolic-pressure`, `respiratory-rate`, `temperature`, `oxygen-saturation`.
- One input per concept, `onMissing: indeterminate`. A concept with no recorded value counts as not documented. Unknown, not-collected and entered-in-error never count as documented and never as zero or normal (core rule: unknown stays unknown).
- Outputs: `documentedCount` (value, count of documented concepts, 0 to 6) and `documentedConcepts` (classification or list of the concept keys documented, whichever the output schema allows; grep `valueType` in `ccis/schemas/`). Both carry `warnings`, `limitations`, `missingDataNotes`.
- Computation uses only whitelist operators from `ccis-exec.js` (`is-present`, `if`, `add`, `count`, `select`).
- Standard `0.2.0`, operator set `ccis-core-ops` `0.2.0`, status `draft`, provenance says synthetic, evidence says none claimed, `interpretation.prohibited` forbids reading the count as quality or timeliness of care, or as an alert.

## Files to read (5 at most, ranges only)
- `test/ccis-sample-gap-analytic.test.js` lines 1 to 40 (test pattern, pinned checksum, SDK route identity).
- `ccis/examples/diabetes-ckd/diabetes-ckd.sample-gap.analytics.json` keys other than `computation` (shape to copy).
- `ccis-exec.js` lines 27 to 43 (operator set, whitelist).
- `ccis/examples/ecosystem/core.vitals.element.json` (`fields[].concept.code`, `cardinality`).
- `ccis-sdk-analytics.js` by `grep -n "export"`.

## Files to change or create
- New: `ccis/examples/ecosystem/core.vitals-documentation-completeness.analytics.json` (the sorted SDK output, as in the sample-gap test).
- New: fixtures under `ccis/fixtures/ecosystem/vitals-completeness/`: at most 5 envelope and expected pairs, hand-calculated in the test as comments: all six documented (6), none documented (0), three documented (3), one concept entered-in-error (not counted), one concept unknown (not counted).
- New: `test/ccis-vitals-completeness.test.js`, at most 8 cases: validates with `core.vitals` known and every layer passed; canonical bytes and pinned checksum; SDK route identical; manifest pin and exactly six inputs; fixtures give the hand-calculated results; no `parameters`; interpretation forbids quality reading; hostile string in a label stays plain text.
- Mirror row `ECO-E5` in `CCIS_TASK_TRACKER.md`. Studio tracker row E5 updated.

## Open points the build must settle first (probe before writing)
1. `temp` is a `quantity` field. Gap B9b (ED-59) says a rule cannot read a quantity record with `is-present`. Probe whether an analytics input can. If not: count the other five concepts, say so in `limitations`, and note it in the row. Do not build around it with a workaround. If the probe shows it blocks the package, STOP and add row `E5a`.
2. Vitals fields are repeating (`max: unbounded`). Inputs are single-valued (CCIS D-048, no `first`/`last`). Check how the executor treats several records for one input (see the `conflicting-01` fixture) and follow it. Do not pick one record silently.
3. Use at most 3 new `ED-` rows (next free number after ED-135).

## Tests to run
Only `node --test test/ccis-vitals-completeness.test.js` plus the safety files CCIS names in its tracker; Node 22 or newer. At most 3 deliberate-breakage checks (for example: count an unknown as documented, drop a pin, change one operand; each must fail, then restore). Write down any test that could not run.

## Size guard
1 JSON, up to 10 fixture files, 1 test file, no module, no dependency. If it needs more, split.

## Safety notes
Synthetic fixtures labelled as such. No clinical wording beyond concept names already in `core.vitals`. Pending clinician review (ED-2); the package stays `draft`.

## Context impact
Next rows E6 and E7 copy this package's shape. E12 lists it in `basic-emr`, `dm`, `ckd` and `dm-ckd` and E13 builds it into the market, so keep the id stable: `core.vitals-documentation-completeness`.
