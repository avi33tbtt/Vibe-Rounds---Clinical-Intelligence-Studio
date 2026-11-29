# Chunk E14: acceptance of a DM+CKD envelope through `npm run accept` (CCIS)

Prototype. Synthetic data only. Not for clinical use.

## Why this row exists
`npm run accept` (row 3.11) proves the whole slice for the snake demo only: constants in `scripts/accept.js` name the snake envelope, pathway and expected file. The ecosystem content (phase C, E) has unit tests per analytic but no end-to-end proof from an envelope. E14 adds one DM+CKD envelope, a hand-calculated expected file and an ecosystem mode of the same script. The snake mode and its tests stay unchanged.

## Decision to make visible
D17 (EMR export of the envelope) lives in the EMR repo, which this row does not clone (one other repo per row). So the fixture is written by hand against the CCIS import contract (`docs/IMPORT-CONTRACT.md`) and the shape of `ccis/fixtures/diabetes-ckd/normal-01-targets.envelope.json` (top-level `envelope`, `inclusions`, `case`, `applied`, `observations`, `events`), concept codes in the `local` system. A byte-for-byte comparison with a real EMR export belongs to G1 and G3. Say so in the fixture note and in the ED row.

## What to build
1. **Probe first (no files).** Run `node ccis-cli.js run --market market-ecosystem --pathway dm-ckd --envelope <draft> --out x --at <time>` on a draft envelope. If the CLI cannot run ecosystem analytics (number binding E5a, `evaluation-time` E6a, latest-record E6b), STOP and report which part to split off (new row `E14a`); do not rewrite the CLI inside this row.
2. `ccis/fixtures/ecosystem/dm-ckd-acceptance/case.envelope.json`: one synthetic person, `applied` lists the `dm-ckd` elements and pathway at `0.1.0`; observations for vitals, one HbA1c and one eGFR (different times, so the paired span is non-zero), glycaemic and kidney measures the analytics read; one deliberately missing item so a completeness analytic reports a gap.
3. `.../case.expected.json`: the `parameters` supplied (intervals and the paired window are disabled by default; supply them here only as demo numbers, labelled synthetic, per ED-145/146) and, for each of the six analytics, the expected `outputId` values, hand-calculated, with the arithmetic in a `how` line. No clinical meaning is claimed.
4. `scripts/accept.js`: new `--set ecosystem` flag (default snake, unchanged). In that mode the constants above come from the new fixture and the market is `market-ecosystem/`. Steps stay: app-page, import, compat, run-oracle, rerun, show.

## Files to read (5 at most)
`scripts/accept.js` (87 lines, seen); `ccis/fixtures/diabetes-ckd/normal-01-targets.envelope.json` (head only); `ccis/fixtures/ecosystem/dm-ckd-paired-documentation/cases.json` (cases 1 to 3); `test/ccis-accept.test.js` (head, to copy its style); one analytic file for output ids (`dm.glycaemic-monitoring-gap`, `outputs` only).

## Files to change
`scripts/accept.js` (about 12 lines), 2 new fixture files, new `test/ccis-accept-ecosystem.test.js` (at most 8 cases: pass in a child process; same output twice; every expected output present; a changed byte in the market fails; a missing parameter gives the documented `parameter-not-enabled`; snake mode unchanged; no patient identity field; no path or time in the output). Mirror row `ECO-E14` in `CCIS_TASK_TRACKER.md`; Studio row; at most 2 `DECISIONS.md` rows (ED-150 hand-written envelope, ED-151 only if the demo parameter numbers need a rule).

## Tests to run
New test, `ccis-accept`, `ccis-accept-negative`, `ccis-ecosystem-dm-ckd`, `ccis-market-ecosystem`, `npm run accept` in both modes. At most 3 breakage checks (change one expected value, drop an observation, change one market byte). Baseline fails to expect: jsdom missing and generated-validator checks (52 in the full suite).

## Size guard
1 script edit, 2 fixtures, 1 test. If the probe fails, or the expected values need more than 6 analytics-worth of arithmetic to check by hand, split (E14a fixture, E14b script).

## Safety notes
Synthetic person, no identity, no narrative. Parameter numbers are demo values, never clinical thresholds (ED-2).

## Context impact
E15 then writes LIMITATIONS and the README ecosystem section from what E14 proved.
