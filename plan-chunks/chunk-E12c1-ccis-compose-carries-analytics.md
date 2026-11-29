# Chunk E12c1: `composePathway` carries the source pathways' analytics (CCIS)

Prototype. Synthetic data only. Not for clinical use.

## Why this row exists
E12c was split (its own text says: split if a compose module changes). `composePathway` builds the composed pathway from scratch and drops any `analytics` member, so `dm-ckd` lists none. The Studio composition rows (F17, F33) use the same module, so the carrying must live in the module, not in a build script, or the Studio could not reproduce the `dm-ckd` bytes. E12c1: the module carries the analytics the source pathways already list and `dm-ckd` is regenerated. E12c2: the paired DM+CKD analytic, which neither source lists, through a new explicit input. E12c is DONE when both are.

## What to build
In `ccis-compose-pathway.js` (92 lines), after the existing reference list:
- Collect the `analytics` entries of every source pathway. Same `ref.id` listed twice is one entry. Same id with different `ref.range`: blocker `analytics-conflict` (never pick one). Requirement: `required` if any source says `required`, else `optional` (the stricter one; add a note in `notes`).
- Each entry's version comes from the source pathway's own `manifest.references` (type `analytics-package`, same id). Missing there: blocker `analytics-reference-missing`.
- Output `pathway.analytics`, sorted by id, and append the matching `{id, type: 'analytics-package', version}` to `manifest.references` after the existing group and pathway references, sorted by id. No source lists any: no `analytics` member and no new reference (existing bytes unchanged).
- Result for `dm-ckd`: five entries (`ckd.kidney-function-completeness`, `ckd.kidney-function-monitoring-gap`, `core.vitals-documentation-completeness` once, `dm.glycaemic-documentation-completeness`, `dm.glycaemic-monitoring-gap`), all `optional`.
No script change is expected: `build-ecosystem-dm-ckd.js` already passes `[dm, ckd]`.

## Files to read (5 at most)
`ccis-compose-pathway.js` (whole); `test/ccis-compose-pathway.test.js` lines 1 to 45 (its `base()` helper); `test/ccis-ecosystem-dm-ckd.test.js` lines 19 to 52; `scripts/build-ecosystem-dm-ckd.js` (seen, confirm no edit); `ccis/examples/ecosystem/dm.pathway.json` (`analytics` and `references` only).

## Files to change
- `ccis-compose-pathway.js`: about 15 lines.
- Regenerate `ccis/examples/ecosystem/dm-ckd.pathway.json` with the script. The group file and the conflict-report fixture must not change.
- `test/ccis-ecosystem-dm-ckd.test.js`: `known` also holds the five analytics files; the references expectation gains them; no other edit.
- New `test/ccis-compose-pathway-analytics.test.js`, at most 8 cases with small in-memory pathways: union and dedupe; stricter requirement; range conflict blocker; missing version reference blocker; none listed leaves bytes equal to the old output; source order does not change the bytes; references sorted and typed; no number, markup or link.
- Rebuild `market-ecosystem/` (only the `dm-ckd` pathway copy and the index change; all five analytics are already published). `ccis-market-ecosystem.test.js` needs no edit unless ids change.
- Mirror row `ECO-E12c1` in `CCIS_TASK_TRACKER.md`; Studio tracker row; at most 1 `DECISIONS.md` row (ED-148: carry rule, stricter requirement, conflict is a blocker, sorted output).

## Tests to run
The new test, `ccis-compose-pathway`, `ccis-compose-group`, `ccis-compose` (whichever exist), `ccis-ecosystem-dm-ckd`, `ccis-ecosystem-pathway-analytics`, `ccis-market-ecosystem`, `ccis-compat-static`. At most 3 breakage checks (drop the dedupe, take `optional` over `required`, skip the conflict blocker); each must fail, then restore. Baseline fails to expect: `jsdom` missing and 2 generated-validator checks.

## Size guard
1 module edit (about 15 lines), 1 regenerated JSON, the market `dm-ckd` copy and index, 1 test edit, 1 new test; no schema, validator or SDK change, no dependency. CHANGELOG: composition is tooling, not the standard; if the amendment rule says otherwise, STOP and ask.

## Safety notes
Composition is by reference. Nothing is copied, no interval or rule is created, no analytic is chosen on the author's behalf: only what the sources already list.

## Context impact
E12c2 adds the paired analytic through an explicit input and joins it to the market. E13 then only needs docs and a check.
