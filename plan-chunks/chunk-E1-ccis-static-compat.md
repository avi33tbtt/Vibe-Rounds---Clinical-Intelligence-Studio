# Chunk E1: static pathway compatibility (tracker E1)

Prototype. Synthetic data only. Not for clinical use. Repo: CCIS. Needs: B21 (DONE). Next: E2 (catalogue model filters by pathway). Rules: CCIS `plan-chunks/01-core.md` (pure module, no clock, unknown never false), ED-6, ED-20; Studio rules 6, 8, 12, 13. Standard stays 0.2.0.

## Why
The Studio (F20) and the catalogue (E2, E3) must say whether an analytics package fits a pathway before any patient data exists. Today `resolveCompatibility` without a context already skips the context checks, but it reports data readiness as "Needs data" (CMP-4-01) and a pathway-level outcome of "Needs data", which is wrong for an authoring screen. E1 adds a result that never mentions data.

## What to build
In `ccis-compat.js` add one export and one small helper, about 40 lines:

`resolveStaticCompat({ pathway, held, runtime, request }) -> result`

- Calls `resolveCompatibility` with `context` left out, then post-processes each entry (the pathway and every package):
  - check 4 (data readiness) becomes `{ check: 4, name: 'data-readiness', state: 'not-assessed', satisfied: [], findings: [] }`. `not-assessed` is a new state for this result only; `STATE_RANK` and the frozen reason catalogue (COMPAT_REASONS) do not change.
  - `missingData` becomes `[]`; findings CMP-4-xx are removed with the check.
  - the outcome is recomputed from the other five checks with the same rules as `outcomeOf`, treating `not-assessed` as met, so only `compatible`, `compatible-with-limitations`, `incompatible`, `not-eligible` can occur. `needs-data` never does.
  - `policy` is left out of every entry: a static result is never permission to run (`executionPolicy` is not called). `outcomeLabel`, `satisfied` and `needed` are recomputed from the new checks.
- `resultForm` is `ccis-compatibility-static/1`, so no reader can mistake it for a run-time result. `compatVersion` and `mode` as in the full result.
- Pure: same input, same bytes; input objects are not mutated (frozen-input test).

Do not change `resolveCompatibility`, `outcomeOf`, `finish` or the catalogue code. If the post-processing cannot be done without touching them, STOP and split.

## Files to read at build (5 max)
`ccis-compat.js` lines 73 to 83, 150 to 170 and 239 to 255, 330 to 360 and the last 25 lines (use `sed -n`); `test/ccis-compat.test.js` lines 1 to 60 and 105 to 118 (setup and the catalogue-view case). Grep for the rest. Do not read the other repos.

## Files to change
Edit: `ccis-compat.js`. New: `test/ccis-compat-static.test.js` (at most 8 cases, snake fixtures as in the existing test; copy the helpers, do not import between tests).
Mirror row `ECO-E1` in `CCIS_TASK_TRACKER.md`. No CHANGELOG edit (an amendment needs your approval; the new export is noted in the tracker row and Studio notes).

## Tests (hand-calculated)
1. Snake pathway with both analytics packages, valid runtime, no context: pathway and both packages are `compatible`; check 4 is `not-assessed` in all three; no `missingData`; no `policy`.
2. The full result for the same input is `needs-data` for the packages (existing behaviour, unchanged).
3. Remove the optional package from `held`: pathway `compatible-with-limitations` (CMP-1-07), no data wording.
4. Remove the element from `held`: `incompatible` (CMP-1-01).
5. Pathway status `rejected`: `not-eligible` (CMP-6-01).
6. Engine version outside a package's range: that package `incompatible` (CMP-5-01).
7. A context passed by mistake is ignored (same bytes as case 1).
8. Frozen input, run twice, byte-identical; `resultForm` is `ccis-compatibility-static/1`.
Safety files: `test/ccis-compat.test.js` (existing, must stay green) and the CCIS rule-catalogue test the tracker names. At most 3 breakage checks (for example: leave check 4 as `needs-data`; call `executionPolicy`; mutate input), each restored.

## Size guard
1 module edit (about 40 lines added, under 640 total), 1 new test file. Node 22. STOP and split if it needs a new module or touches `resolveCompatibility`.

## Safety notes
No patient value, no clock. The static result says nothing about data and never grants a run (standing rules 4 and 6). Synthetic fixtures only.

## Decisions on build
ED-130 (reserved): static compatibility is a separate result form with a `not-assessed` data check and no policy, so a catalogue or Studio screen cannot read "compatible" as "may run".
