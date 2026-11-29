# Chunk E6b1: "latest record" input and `record-time` reference, language and executor (CCIS)

Prototype. Synthetic data only. Not for clinical use.

## Why this is a split, and a smaller design than the row text
E6b says "a series input". A real series (a list value plus first, last, min, max over it) would add a value type and operators across schema, SDK, validator and executor: too big and not needed. E6, E8 and E10 need two things only: the latest of several records, and the time of that record. So E6b is built as **latest-record input** and split: **E6b1** (this chunk) is the language and the executor, tested through `evaluateOutput`; **E6b2** is the binder (pick the latest record, pass its time), its own chunk file after E6b1 is DONE. B9a (`first`, `last` over a series) stays `LOCKED`.

## What to build
- Input member `pick`: the one allowed value `"latest"`, optional (`ccis/schemas/analytics.schema.json` input item, lines 50 to 66; `ccis-sdk-analytics.js` `analyticsInput`, lines 22 to 36). An input without it behaves exactly as today (several records give `conflicting`).
- Reserved reference leaf `{ "ref": "record-time", "id": "<input key>" }`: the time of the record that input picked, as an instant for `time-diff`. Schema reference shapes (lines 255 to 275, beside the E6a1 shape), SDK `exprWith` and a `recordTime(id)` helper (not named with the text `eval`; the SDK purity scans forbid it), constant kept in `ccis-exec.js` like `TIME_REF`.
- Validator (`ccis-validator-semantic.js` lines 236 to 262 and 386 to 392): types it `datetime`, marks the input used, and reports a clear error under the existing V4-003 when the id is undeclared or the input has no `pick`. No new rule id (the rule catalogue tests stay unchanged).
- Executor (`ccis-exec.js` lines 149 to 156, 241 to 255, 301 to 318): `bindInputs` accepts an optional `time` on a present input (`{ t: 'instant', ms }`; anything else is X-014). The structural check allows the reference only for a declared input with `pick` (otherwise X-004 undeclared, X-005 not a pick input). `refValue` returns the instant; if the input is not `present`, or has no time, it returns the usual unknown (input state, or `unreadable`), never a number. No new X code. Callers that pass no `time` (bind, rules) are unchanged.
- CHANGELOG amendment A-012 (needs your approval): additive to 0.2.0. Regenerate `ccis/validators/ccis-validators.js` (`node scripts/build-validators.js`) and `index.html` (`node scripts/build-app.js`).

## Files to read (5 at most, ranges only)
The ranges above, plus `test/ccis-evaluation-time.test.js` (builder to copy).

## Files to change / create
Edit: schema, `ccis-sdk-analytics.js`, `ccis-validator-semantic.js`, `ccis-exec.js`, `CHANGELOG.md`; regenerate validators and `index.html`. Create `test/ccis-latest-record.test.js` (at most 8 cases). No new module, no dependency.

## Tests (8 cases, hand-calculated, through `evaluateOutput`)
1. An analytic using `pick` and `record-time` validates, all layers.
2. E7 stays byte-identical, checksum pinned.
3. `time-diff(record-time(glu), evaluation-time)`: record `2026-03-01T12:00:00Z`, time `2026-03-02T12:00:00Z`, is 1440 min.
4. Present input with no `time`: unknown (`unreadable`), no number.
5. Absent input: unknown with state `absent`, no number.
6. `record-time` on an input without `pick`: validator error V4-003; executor X-005.
7. Undeclared id: X-004; a malformed `time` (string, fraction): X-014.
8. SDK and JSON routes identical; text plain.
Breakage checks (at most 3): return 0 ms; allow it on a non-pick input; drop the X-014 check. Each must fail, then restore.

## Size guard
5 small edits, 1 test, 2 regenerated files. If more than about 60 changed lines are needed outside the test, STOP and split again. At most 1 new `ED-` row (ED-143): which time counts is the record's `effective` time, never the recorded-at time.

## Safety notes
No window or interval is added; clinical parameters stay disabled (ED-2). A tie or an unreadable time among several records is never guessed: that rule belongs to E6b2 and gives `conflicting`.

## Context impact
E6b2 wires the binder. Then E6, E8 and E10 (monitoring gaps, ED-140) can be built, then E12 to E15.
