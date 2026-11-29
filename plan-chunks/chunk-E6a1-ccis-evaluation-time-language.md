# Chunk E6a1: reserved reference `evaluation-time`, language and executor (CCIS)

Prototype. Synthetic data only. Not for clinical use.

## Why this is a split
E6a touches schema, SDK, validator, executor, binder and rules. That is over the size guard, so it is split (rule 6): **E6a1** (this chunk) is the language and the executor, tested by calling `evaluateOutput` directly. **E6a2** wires the binder and the run path and proves it with one fixture analytic (its own chunk file, written after E6a1 is DONE). Nothing here changes a pathway, element, observation or existing analytic.

## What to build
A reserved reference leaf `{ "ref": "evaluation-time" }` (no `id`) usable in analytics expressions. It evaluates to the run's evaluation time as an instant `{ t: 'instant', ms }`, so `time-diff` works on it with a `datetime` input (`time-diff(a, b)` is `b - a` in minutes, unchanged). No new operator, no clock read (core rule: evaluation time is an input). Standard stays `0.2.0` and is additive: an artefact that never uses the reference validates and runs byte-identically, and no checksum of an existing artefact changes.

- Schema (`ccis/schemas/analytics.schema.json` around line 262 to 270): add a second reference shape, `ref` const `evaluation-time`, no `id`, `additionalProperties: false`.
- SDK (`ccis-sdk-analytics.js` lines 61 to 85): `evaluationTime = () => expr({ ref: 'evaluation-time' })` beside `input`, `param`, `conv`; the `refKinds` shape check accepts it without `id`.
- Validator (`ccis-validator-semantic.js` lines 236 to 262): the walker types it as `datetime`; no id lookup, so no V4-003. Operators accept it where a `datetime` is wanted (line 324 to 326). Use of it in a rule pack stays refused by the existing rule-pack shape check (that is B14b, not this row).
- Executor (`ccis-exec.js` lines 149 to 154, 287, 301 to 315): `evaluateOutput` gains an optional `evaluationTime` argument (ISO string). The structural check allows `ref: 'evaluation-time'` without `id` (today X-012). `refValue` returns the instant. If the expression uses it and no valid time was given, refuse with the next free `X-` code (find it with `grep -on "X-0[0-9][0-9]" ccis-exec.js`); never default to now, never read a clock. Callers that pass no time (`ccis-bind.js:390`, `ccis-rules.js:74`) stay unchanged here.
- CHANGELOG amendment (needs your approval, as the CCIS rules require): one entry under the amendment rule, additive to 0.2.0.

## Files to read (5 at most, ranges only)
`ccis-exec.js` 140-160, 287-320; `ccis-validator-semantic.js` 236-262, 320-330; `ccis-sdk-analytics.js` 55-90; `ccis/schemas/analytics.schema.json` 255-275; `test/ccis-dm-glycaemic-completeness.test.js` (test pattern).

## Files to change / create
Edit: the schema, `ccis-sdk-analytics.js`, `ccis-validator-semantic.js`, `ccis-exec.js`, `CHANGELOG.md`. Create: `test/ccis-evaluation-time.test.js` (at most 8 cases). No new module, no dependency, no `index.html` change (rebuild only if `--check` fails).

## Tests (8 cases, hand-calculated)
1. Schema and validator accept an analytic using the reference; all eight layers pass.
2. An existing analytic (E7) is byte-identical and keeps its pinned checksum.
3. `time-diff(datetime input, evaluation-time)`: input `2026-03-01T12:00:00Z`, time `2026-03-02T12:00:00Z` gives 1440 min.
4. An input after the evaluation time gives -60 for 11:00 after 12:00 (sign is not hidden).
5. Used with no `evaluationTime` argument: refused with the new X-code, no value.
6. A bad time string (`yesterday`, a date with no zone) refused the same way.
7. `ref: 'evaluation-time'` with an `id`, or in `convert`'s second argument, is refused.
8. SDK route and JSON route compile to identical bytes; text has no `<`, `>` or links.
Breakage checks (at most 3): return 0 ms instead of the time; drop the missing-time refusal; allow an `id`. Each must fail, then restore.

## Run
`node --test test/ccis-evaluation-time.test.js` plus `ccis-exec`, `ccis-sdk-analytics`, `ccis-validator` and ecosystem tests; `npm ci` first if `jsdom` is missing.

## Size guard
1 test file, 5 small edits, 1 CHANGELOG entry. If more than about 60 changed lines are needed outside the test, STOP and split again. At most 1 new `ED-` row (ED-142): `evaluation-time` is the one reserved name for analytics and, later, rules (B14b reuses it).

## Safety notes
Evaluation time is an input, not a clock. The reference gives time only: no window, interval or threshold is added, and clinical parameters stay disabled (ED-2).

## Context impact
E6a2 wires the binder. E6b (series input) and then E6, E8 and E10 follow. B14b may reuse this reference for rules.
