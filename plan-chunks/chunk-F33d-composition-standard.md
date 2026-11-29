# Chunk F33d: standard version of the composed group and pathway (Studio repo)

Prototype. Synthetic data only. Not for clinical use. Needs: F33b (DONE). Next: F33c. Decision: ED-191 (working choice below). Found in the F33 probe (ED-188, point 1).

## Why
`compose` and `composeAll` write `standard.version` from the vendored `STANDARD_VERSION` (`0.1.0`, ED-156). The CCIS `dm-ckd` files carry `0.2.0`, the standard the ecosystem targets (B21). You did not answer ED-188, so this row takes the recommended option as a working choice; say "no ED-188" and it is not built.

## What to build (1 module edit, 1 test)
Edit `src/composition.js` (139 lines, guard 160):
- `newComposition()` gains `standardVersion: null`.
- New export `COMPOSITION_STANDARDS = ['0.1.0', '0.2.0']` and `chooseStandard(c, v)`: `v` is `null` or one of those; anything else is refused with C-002 (`refuse(c, 1)`).
- `compose` and `composeAll` use `c.standardVersion ?? STANDARD_VERSION` for both manifests. Unset keeps today's bytes, so older tests stay valid (ED-191).
- Nothing else changes: no default of `0.2.0`, no edit of vendored files, no change to element or pathway forms (they stay at `0.1.0`, ED-156).
ED-191 (working choice): an explicit, per-composition choice with the list above, unset = `0.1.0`. A composed 0.2.0 artefact may reference elements written at 0.1.0 (the CCIS `dm-ckd` does), so no element is rewritten.
Not in this row: a view control; a global switch; the acceptance test (F33c).

## Files to read (5 at most)
This tracker; `plan-chunks/01-core.md`; `src/composition.js` lines 28 to 35 and 96 to 139; `test/composition-stages.test.js` lines 1 to 30 (helpers); `vendor/ccis/ccis-validation-record.js` line 16.

## Files to change
Edit `src/composition.js`; new `test/composition-standard.test.js` (at most 8 cases); `CHANGELOG.md`; tracker rows; `DECISIONS.md` (ED-191). Rebuild `index.html`, since the page bundles `composition.js`.

## Tests (at most 8 cases)
1. New composition has `standardVersion: null`; `0.2.0`, `0.1.0` and `null` are accepted.
2. `0.3.0`, `''`, a number and `undefined` are refused with C-002 and the state is unchanged.
3. Unset: group and pathway manifests read `0.1.0` (today's bytes).
4. `0.2.0`: both manifests read `standard.version` `0.2.0`; nothing else in the bytes changes (compare with the unset result after replacing that one value).
5. The group and pathway at `0.2.0` pass `validatePanel` with no error.
6. `compose` alone (the group) also uses the choice.
7. Canonical and repeatable (two runs, equal bytes).
8. The composition is frozen; the source pathways and elements are not changed.

Run the new test, `composition-stages`, `composition-analytics`, `composition`, `composition-pathway`, `composition-view`, `composition-mount`, `wire-composition`, `source-sweep`, then `node --test` and `npm run build:check`. At most 3 breakage checks: ignore the choice in `compose`; ignore it in `composeAll`; accept any string in `chooseStandard`. Restore each.

## Size guard
About 8 lines added to the module, one test about 80 lines. STOP and split if the validator refuses a `0.2.0` pathway that the CCIS files pass (a finding: report it).

## Safety notes
A version string only; no clinical content, no FHIR. Values are checked against a fixed list, never echoed.

## Context impact
After this row F33c compares bytes with CCIS (group and pathway at `0.2.0`, stages from `dm`, the paired package).
