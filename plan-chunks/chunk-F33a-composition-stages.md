# Chunk F33a: stages for the composed pathway (Studio repo)

Prototype. Synthetic data only. Not for clinical use. Needs: F32 (DONE). Next: F33b. Decision: ED-189 (working choice below). Found in the F33 probe (ED-188, point 2).

## Why
`composeAll` gives every composed pathway the one placeholder stage (ED-163, ED-167). CCIS built `dm-ckd` with the stages of `dm`, so the bytes differ. The author must be able to say which source pathway's stages the composed pathway keeps. Stage editing is still not built.

## What to build (1 module edit, 1 test)
Edit `src/composition.js` (113 lines now, guard 160):
- `newComposition()` gains `stagesFrom: null`.
- New `chooseStages(c, key)`: `key` must be one of `c.pathways`, or `null` to go back to the placeholder; otherwise refused with the existing C-002 refusal (`refuse(c, 2)`). Returns `done(c')` like the other setters.
- `removePathway(c, key)` also sets `stagesFrom` to `null` when it removes the chosen pathway.
- `composeAll`: when `stagesFrom` is set, the stages are a deep copy of that source pathway's `stages` (from `pickedFrom`, same lookup as the picks), unchanged; when it is `null`, the placeholder as before. No default pick: an unset choice keeps today's bytes, so older tests stay valid.
- If the chosen pathway has no stages (cannot happen for a valid pathway), `composeAll` gives pathway `null` with note C-004 and does not guess.
ED-189 (working choice): explicit choice, `null` by default, because a silent default (the first pick) would change the output of every existing composition test and hide a decision the author should make.
Not in this row: a view control (a later row adds the select beside the owner choices), stage editing, `extraAnalytics` (F33b), the standard version (ED-188 point 1).

## Files to read (5 at most)
This tracker; `plan-chunks/01-core.md`; `src/composition.js` lines 20 to 113; `test/composition-pathway.test.js` lines 1 to 40 (helpers); `src/pathway-form.js` line 25 (`PLACEHOLDER_STAGE`).

## Files to change
Edit `src/composition.js`; new `test/composition-stages.test.js` (at most 8 cases); `CHANGELOG.md`; tracker rows; `DECISIONS.md` (ED-189). `index.html` is rebuilt only if `composition.js` is in the page bundle: run `npm run build` and `build:check`; if the page changes, say so.

## Tests (at most 8 cases)
1. New composition has `stagesFrom: null`; `chooseStages` accepts a picked key and `null`.
2. A key not picked, or a non-string, is refused (C-002) and the state is unchanged.
3. Unset: the composed pathway stages equal the placeholder (today's bytes).
4. Set: the composed pathway stages deep-equal the chosen source pathway's stages.
5. Choosing the second pathway gives that pathway's stages, not the first's.
6. Removing the chosen pathway resets the choice to `null`.
7. Output is canonical and repeatable (two runs, equal bytes) and the pathway still validates (`validatePanel`, no error).
8. The returned composition is deep-frozen and the source pathway is not changed.

Run the new test, `composition`, `composition-pathway`, `composition-view`, `composition-mount`, `wire-composition`, `source-sweep`, then `node --test` and `npm run build:check`. At most 3 breakage checks: ignore the choice in `composeAll`; skip the reset in `removePathway`; drop the pick test in `chooseStages`. Restore each.

## Size guard
About 10 lines added to the module, one test about 80 lines. STOP and split if an older test needs more than a one-line change.

## Safety notes
Layout only; stage text is copied from a published pathway and shown as text only (rule 9). No clinical content, no FHIR.

## Context impact
F33b adds `extraAnalytics` the same way; F33c compares the bytes with CCIS.
