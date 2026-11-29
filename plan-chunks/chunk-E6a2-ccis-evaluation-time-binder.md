# Chunk E6a2: pass the evaluation time through the binder (CCIS)

Prototype. Synthetic data only. Not for clinical use.

## What to build
E6a1 (DONE, ED-142) lets an analytic read `{ "ref": "evaluation-time" }`, but `runAnalytic` in `ccis-bind.js` does not hand the time to the executor, so such an analytic is refused today. This row closes that: one small edit and one test. No new analytic is published (the test builds its own throwaway one, as the E6a1 test does), so no market content, no checksum of any shipped artefact and no `index.html` content other than the rebuilt bundle changes.

- `ccis-bind.js` `runAnalytic` (lines 376 to 394): after the existing B-003 check, compute `ms = instantOf({ value: evaluationTime, zone: 'stated' })` once and pass `evaluationTime: { t: 'instant', ms }` to `evaluateOutput` (line 390). The string in the returned `evaluationTime` field stays as it is. `instantOf` already handles offsets, so `+01:00` and `Z` give the same instant. A bad or missing time keeps today's B-003, before anything is evaluated.
- `ccis-rules.js` and `ccis-run.js` stay unchanged: `ccis-run.js:265` already passes the string to `runAnalytic`, and rules do not use the reference (B14b decides that).
- No new refusal id, no new `ED-` row unless the probe below surprises (at most 1).

## Files to read (5 at most, ranges only)
`ccis-bind.js` 74-90, 100-128, 376-396; `test/ccis-evaluation-time.test.js` (builder to copy: `spec`, `doc`, `prep`); `ccis-bind.js` `buildResult` by `grep -n "function buildResult"` only if the probe needs it.

## Files to change / create
Edit: `ccis-bind.js`. Create: `test/ccis-evaluation-time-bind.test.js` (at most 8 cases). Rebuild `index.html` only if `node scripts/build-app.js --check` says it differs (the bundle contains the binder). No dependency, no new module.

## Open point (probe first)
What `runAnalytic` returns for a `quantity` output when the input is absent, `not-collected`, or a datetime the binder cannot read (`instantOf` gives null: input `present` with no value). Expected: the output carries its declared non-value state (`needs-data`), never a number and never 0. If a case surprises, pin what the binder does, say so in the notes and stop before changing any other module.

## Tests (8 cases, hand-calculated, through `runAnalytic` with a `ccis-context/1` object)
1. Arrival `2026-03-01T12:00:00Z`, time `2026-03-02T12:00:00Z`: 1440 min.
2. Same instant stated as `2026-03-02T13:00:00+01:00`: still 1440.
3. Arrival one hour after the time: -60.
4. No arrival record: no number, declared non-value state.
5. Arrival `not-collected`: same, never 0.
6. Arrival present but unreadable: same, never a number.
7. Time missing or `2026-03-02T12:00:00` (no offset): B-003, no results.
8. Same context and time twice: byte-identical results (canonical JSON).
Breakage checks (at most 3, each must fail, then restore): pass `ms: 0`; stop passing the time (X-019 surfaces as B-009); ignore the offset.

## Run
`node --test test/ccis-evaluation-time-bind.test.js test/ccis-evaluation-time.test.js test/ccis-bind*.test.js test/ccis-run*.test.js test/ccis-exec.test.js` and the ecosystem tests. Known baseline fails: `4.2d.1` operator list and the generated-validators scan (both fail without any change).

## Size guard
1 edit of about 4 lines, 1 test, maybe 1 regenerated bundle. If the edit grows past 15 lines, STOP and split.

## Safety notes
The time is an input; nothing reads a clock. Elapsed time is descriptive only, with no window or threshold; clinical parameters stay disabled (ED-2).

## Context impact
After this, E6b (series input: latest of several records and their times) is the last engine row before E6, E8 and E10 (monitoring gaps, ED-140). E6a becomes DONE when this row is.
