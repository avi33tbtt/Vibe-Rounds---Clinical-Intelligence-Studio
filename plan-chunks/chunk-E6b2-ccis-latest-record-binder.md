# Chunk E6b2: the binder picks the latest record and passes its time (CCIS)

Prototype. Synthetic data only. Not for clinical use.

## Why
E6b1 (DONE) added input `pick: latest` and the reference `record-time`; the executor accepts an optional `time` on a present input. Nothing sets it yet: `readContext` in `ccis-bind.js` still gives `conflicting` for several records and never reads `effective`. E6b2 wires it. After it, E6, E8 and E10 (ED-140) can be built.

## What to build
In `readContext` (`ccis-bind.js` lines 97 to 137), only for an input with `pick: 'latest'`; any other input is unchanged (several records stay `conflicting`, D-048):
- Records are the same set as today (matched by concept, entered-in-error ignored).
- Time of a record is `instantOf(o.effective)` (the record's effective time, ED-143, never `recorded`).
- 0 records: `absent`. 1 record: bound as today, and its time attached.
- Several records: if any effective time is unreadable (`instantOf` is null), or two records share the latest time, the input is `conflicting`. Never guessed, even if the values agree. Otherwise the record with the latest time is bound as today, with its time attached.
- Attach `time: { t: 'instant', ms }` only when the picked record is bound `present` with a readable value. An explicit-state record (not-collected and so on) is bound as its state, no time.
- Move the per-record binding (lines 108 to 131) into one local helper `bindRecord(inp, o)` so the single and picked cases share it. No behaviour change for single records.
- `readings` and the conflicting warning are unchanged.
- CHANGELOG amendment A-013 (your approval): binder only, additive in 0.2.0. Regenerate `index.html` (`node scripts/build-app.js`). No schema, SDK, validator or executor change.

## Files to read (ranges only)
`ccis-bind.js` lines 97 to 137 and 376 to 395; `test/ccis-evaluation-time-bind.test.js` (builder to copy); `ccis/schemas/context-envelope.schema.json` lines 425 to 427 (`effective` is a required `time`).

## Files to change / create
Edit `ccis-bind.js`, `CHANGELOG.md`; regenerate `index.html`. Create `test/ccis-latest-record-bind.test.js` (at most 8 cases). No new module, no dependency.

## Tests (8 cases, hand-calculated, through `runAnalytic`, evaluation time `2026-03-02T12:00:00Z`)
Throwaway analytic: input `glu` (datetime, `pick: latest`), outputs `sinceRecord = time-diff(record-time(glu), evaluation-time)` and `sinceValue = time-diff(glu, evaluation-time)`.
1. Two records, effective `2026-03-01T12:00Z` and `2026-03-02T06:00Z`: the later is picked; `sinceRecord` is 360 min and `sinceValue` is that record's value.
2. The same records in reverse order: identical results.
3. Two records with the same latest effective time: `conflicting`, `indeterminate`, no number.
4. Several records, one with an unreadable `effective` (no zone): `conflicting`.
5. One record: time read from `effective`; 1440 min for `2026-03-01T12:00Z`.
6. A newer entered-in-error record is ignored.
7. Offset times: `2026-03-02T17:30:00+05:30` equals 12:00Z, so 0 min. An input without `pick` and two records is still `conflicting`.
8. Latest record is explicit `not-collected`: that state, no number. No records: `absent`, no number.
Also run `ccis-evaluation-time-bind`, `ccis-bind`, `ccis-bind-numbers` tests unchanged.
Breakage checks (at most 3): pick the earliest; guess on a tie; skip an unreadable time. Each must fail, then restore.

## Size guard
About 40 changed lines in `ccis-bind.js`, 1 test, 1 regenerated file. If more are needed, STOP and split. At most 1 new `ED-` row (ED-144): a tie or an unreadable time among several records is never guessed.

## Safety notes
No window or interval is added; clinical parameters stay disabled (ED-2). Unknown stays unknown: no record time is ever invented from `recorded` or the evaluation time.

## Context impact
Then E6, E8 and E10 can be built, then E12 to E15.
