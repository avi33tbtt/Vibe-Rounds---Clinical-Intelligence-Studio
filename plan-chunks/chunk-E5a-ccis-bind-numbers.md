# Chunk E5a: binder reads one present `integer` or `quantity` record (CCIS)

Prototype. Synthetic data only. Not for clinical use.

## What to build
Today `readContext` in `ccis-bind.js` (lines 99 to 120) binds a single present record only for input types `datetime` and `code`; any other type fails `B-005`. So a vitals record (`integer`, `quantity`) cannot run from an envelope (found in E5, ED-137). Add two branches, nothing else:

- `integer`: record `kind` must be `integer` and `value` an integer, else `B-004`. Bound as `{ state: 'present', value: { t: 'number', v, unit } }`.
- `quantity`: record `kind` must be `quantity`, `value` a finite number, `unit` a string, else `B-004`. Same bound shape.
- Unit rule (both): if the record has `unit`, it must be in the input's declared `units`, else `B-004`; no conversion here. If an `integer` record has no `unit` and the input declares exactly one unit, use that unit; with several declared units, `B-004`. Never invent a unit. Record this as one `ED-` row.
- Everything else is unchanged: explicit `state`, absent, entered-in-error excluded, several records give `conflicting`, and `string`, `boolean`, `date` stay `B-005`. `BIND_REFUSALS` list unchanged.

## Files to read (5 at most, ranges only)
- `ccis-bind.js` lines 30 to 60 and 99 to 125.
- `ccis-exec.js` lines 296 to 310 (how an input value reaches `refValue`; `{t:'number', v, unit}` shape).
- `test/ccis-bind.test.js` by `grep -n "B-005\|quantity\|integer"` only.
- `test/ccis-vitals-completeness.test.js` lines 66 to 72 (the pinned gap case).
- `CHANGELOG.md` lines 1 to 20 (amendment format; next is A-010).

## Files to change or create
- Edit `ccis-bind.js`: two branches in `readContext`, about 15 lines. The file stays pure (no clock, no network).
- Edit `test/ccis-vitals-completeness.test.js`: flip the pinned gap case: one `hr` record with value 70 and unit `/min` now gives count 1 (hand-calculated). Edit that one case only.
- New `test/ccis-bind-numbers.test.js`, at most 8 cases: integer bound; quantity bound with declared unit; undeclared unit `B-004`; non-integer value for an integer input `B-004`; wrong `kind` `B-004`; integer without unit and one declared unit; integer without unit and two declared units `B-004`; `string` input still `B-005`.
- CHANGELOG amendment `A-010` (binder reads numeric records), additive, no requirement text changed. Your approval of this chunk is the approval (as for A-009). Add a matrix row only if `grep -n "B-005" ccis/SPEC.md` finds one.
- Mirror row `ECO-E5a` in `CCIS_TASK_TRACKER.md`; Studio tracker row E5a.

## Open points (probe first)
1. Does the EMR envelope carry `unit` on integer observations (see D17 export or `contracts/`)? If not, the single-declared-unit rule is needed; if yes, still keep it for older exports.
2. Do the `diabetes-ckd` sample analytics (0.1.x) declare number inputs bound elsewhere? If a test shows changed behaviour there, STOP and report; do not edit those tests.
3. At most 3 `ED-` rows (next free number after ED-137).

## Tests to run
`node --test test/ccis-bind-numbers.test.js test/ccis-bind.test.js test/ccis-vitals-completeness.test.js test/ccis-combined-fixtures.test.js` and the ecosystem tests. Node 22 or newer. At most 3 breakage checks (for example: accept a non-integer, skip the unit check, bind a `string`; each must fail, then restore). The 4 sweep tests fail on missing `jsdom`, as baseline.

## Size guard
1 module edit (under 25 lines), 1 new test, 1 test case edited, 1 CHANGELOG entry. If more is needed, split.

## Safety notes
Unknown stays unknown: a missing or unreadable value is never zero. A present record without a readable number is a refusal, not a guess. No clinical wording.

## Context impact
Unblocks E14 (envelope acceptance) and probably E7, E9 and E10 (values from records).
