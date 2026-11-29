# Chunk E12c2: `composePathway` takes extra analytics; `dm-ckd` lists the paired analytic (CCIS)

Prototype. Synthetic data only. Not for clinical use.

## Why this row exists
E12c1 made `composePathway` carry the analytics its sources list. The paired analytic `dm-ckd.paired-renal-glycaemic-documentation` (E10) is in neither `dm` nor `ckd`, so a composed pathway can only get it from the author. The author's choice must be an explicit input of the module, so the Studio (F17, F33) can reproduce the `dm-ckd` bytes. Nothing is chosen for the author: no input, no listing.

## What to build
`ccis-compose-pathway.js`: new optional input `extraAnalytics`, an array of `{ ref: {id, range, type: 'analytics-package'}, requirement, version }` (version is the published version to put in `manifest.references`).
- Entries join the same map as the carried ones, so the E12c1 rules apply: same id once, different range is blocker `analytics-conflict`, stricter requirement wins (with a note), output sorted by id.
- An entry missing `ref.id`, `ref.range`, `version` or a valid `requirement` (`required` or `optional`) is blocker `analytics-extra-invalid`. A non-array value is the same blocker.
- `extraAnalytics` absent or empty: bytes identical to the E12c1 output.
- The `version` is not written into `pathway.analytics` (only into the reference).

`scripts/build-ecosystem-dm-ckd.js`: pass `extraAnalytics` with the paired analytic, range `^0.1.0`, `optional`, version read from the analytic file's own manifest (never typed).

`scripts/market-build.js`: add `dm-ckd.paired-renal-glycaemic-documentation.analytics.json` to `ECO_ORDER` before the pathways (the market refuses an unpublished reference, M-005).

## Files to read (5 at most)
`ccis-compose-pathway.js` (analytics block, about lines 55 to 75); `scripts/build-ecosystem-dm-ckd.js` (whole, 50 lines); `scripts/market-build.js` lines 39 to 43; `test/ccis-ecosystem-dm-ckd.test.js` lines 15 to 50; `test/ccis-ecosystem-pathway-analytics.test.js` lines 40 to 52 and 84 to 90.

## Files to change
- `ccis-compose-pathway.js` (about 15 lines), the build script (about 4 lines), `scripts/market-build.js` (1 list item).
- Regenerate `ccis/examples/ecosystem/dm-ckd.pathway.json`; rebuild `market-ecosystem/` (new paired analytic file, `dm-ckd` copy, index). Group file and conflict report must not change.
- `test/ccis-ecosystem-dm-ckd.test.js`: `ANA` gains the paired id (six, all `optional`).
- `test/ccis-ecosystem-pathway-analytics.test.js`: the E12c1 test now expects six including the paired one; the E12b "not listed" check stays for the other pathways.
- `test/ccis-market-ecosystem.test.js`: the `dm-ckd` references expectation gains the paired id (sorted position); entry count if it is asserted.
- New `test/ccis-compose-pathway-extra-analytics.test.js`, at most 8 cases: extra added and sorted; extra equal to a carried one is one entry; range conflict blocker; stricter requirement; each invalid shape blocker; absent equals the E12c1 bytes; version only in the reference; input not changed.
- Mirror row `ECO-E12c2` in `CCIS_TASK_TRACKER.md`; Studio tracker row; at most 1 `DECISIONS.md` row (ED-149).

## Tests to run
The new test; `ccis-compose-pathway`, `ccis-compose-pathway-analytics`, `ccis-compose-group`, `ccis-ecosystem-dm-ckd`, `ccis-ecosystem-pathway-analytics`, `ccis-market-ecosystem`, `ccis-dm-ckd-paired-documentation`, `ccis-compat-static`; `node scripts/market-build.js --set ecosystem --check`. At most 3 breakage checks (ignore `extraAnalytics`, skip validation, write the version into `analytics`); each must fail, then restore.

## Size guard
1 module edit, 2 script edits, 1 regenerated JSON, market files, 3 test edits, 1 new test; no schema, validator or SDK change, no dependency. If the paired analytic fails the static compatibility check against `dm-ckd` (it should: it reads only elements the pathway holds), STOP and report. CHANGELOG: tooling only, no amendment expected.

## Safety notes
Composition by reference. The window parameter of the paired analytic stays disabled; nothing is enabled or defaulted here. No clinical wording is added (ED-2).

## Context impact
After E12c2, E12 is DONE (E12a, E12b, E12c1, E12c2) and E13 only needs the market-build docs and a check.
