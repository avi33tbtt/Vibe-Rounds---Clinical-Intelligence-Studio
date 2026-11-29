# Chunk E12b: pathways `dm` and `ckd` list their analytics (CCIS)

Prototype. Synthetic data only. Not for clinical use.

## What to build
The E12a pattern (`basic-emr`, DONE, ED-147) for the two condition pathways. Each gets an `analytics` list of three optional entries and the same three in `manifest.references` (type `analytics-package`, version `0.1.0`, range `^0.1.0` in the list):
- `dm`: `core.vitals-documentation-completeness`, `dm.glycaemic-documentation-completeness`, `dm.glycaemic-monitoring-gap`.
- `ckd`: `core.vitals-documentation-completeness`, `ckd.kidney-function-completeness`, `ckd.kidney-function-monitoring-gap`.
Each analytic reads only elements its pathway holds (vitals: `core.vitals`; DM: `dm.glycaemic-monitoring`; CKD: `ckd.kidney-function`). Nothing else changes: no element, section, context or text; versions stay `0.1.0`, requirement `optional` (ED-147). The paired DM+CKD analytic belongs to `dm-ckd` (E12c), not here.

## Market (ED-147)
The market refuses a pathway whose analytics is unpublished (M-005). Add the four new analytics to `ECO_ORDER` in `scripts/market-build.js`, after the elements and before the pathways, and rebuild with `node scripts/market-build.js --set ecosystem` (the flag is `--set`). `ccis-market-ecosystem.test.js` ids and title change (17 entries become 21). The paired analytic is added in E12c.

## Files to read (5 at most, ranges only)
`scripts/build-ecosystem-dm-pathway.js` and `scripts/build-ecosystem-ckd-pathway.js` (whole, about 40 lines each); `scripts/build-ecosystem-basic-emr.js` (the E12a lines only: `VITALS_ANALYTICS`, `analytics`, `references`); `test/ccis-ecosystem-basic-emr-analytics.test.js` (copy and adapt); `test/ccis-ecosystem-dm-pathway.test.js` lines 10 to 20 and 64 to 70.

## Files to change
- The two pathway scripts: add the entries. Import `VITALS_ANALYTICS` from the basic-emr script; do not touch the shared `BASE` fields (`stages`, `entryForm`), which `dm` and `ckd` already reuse.
- Regenerate `dm.pathway.json` and `ckd.pathway.json` through the scripts.
- `test/ccis-ecosystem-dm-pathway.test.js` and `test/ccis-ecosystem-ckd-pathway.test.js`: `known()` also returns the pathway's analytics files; reference list in the manifest test gains the three; test 7 stops asserting `analytics` is absent. No other edit.
- New `test/ccis-ecosystem-pathway-analytics.test.js`, at most 8 cases, looping over both pathways: list matches the analytics files (id, version, optional); validates with elements and analytics known; every input element of each analytic is an element of the pathway; static compatibility reports compatible with data not assessed; each file equals its script output; `dm-ckd` test still agrees (see risk); no number, markup or URL in the entries.
- `scripts/market-build.js`, the rebuilt `market-ecosystem/` folder (4 new artefact files, index, `dm` and `ckd` copies), `ccis-market-ecosystem.test.js`.
- Mirror row `ECO-E12b` in `CCIS_TASK_TRACKER.md`; Studio tracker row E12b.

## Risk to check first
`dm-ckd` is composed from `dm` and `ckd` (`scripts/build-ecosystem-dm-ckd.js`). Regenerate `dm`/`ckd`, then run `ccis-ecosystem-dm-ckd` before anything else. If composition now fails or its bytes change, STOP: E12c (composition carrying analytics) must go first; add that as a row and do not half-build.

## Tests to run
The new test, `ccis-ecosystem-dm-pathway`, `ccis-ecosystem-ckd-pathway`, `ccis-ecosystem-basic-emr`, `ccis-ecosystem-dm-ckd`, `ccis-market-ecosystem`, `ccis-compat-static`. At most 3 breakage checks (drop a reference, wrong range, add an analytic whose element the pathway lacks); each must fail, then restore. Baseline fails to expect: `jsdom` missing, 2 generated-validator checks.

## Size guard
2 script edits, 2 regenerated JSON, the market folder, 3 test edits, 1 new test; no module, schema or validator change. If it does not fit, split by pathway (E12b1 `dm`, E12b2 `ckd`).

## Safety notes
Synthetic. A list names packages; it authorises nothing and adds no interval or rule. The gap analytics still ship with disabled parameters.
