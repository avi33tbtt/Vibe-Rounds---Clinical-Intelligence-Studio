# Chunk E2: catalogue model filters analytics by pathway (tracker E2)

Prototype. Synthetic data only. Not for clinical use. Repo: CCIS. Needs: E1 (DONE), B15 (DONE). Next: E3 (view). Rules: CCIS `plan-chunks/01-core.md` (pure, no clock, unknown never compatible), ED-6, ED-20; Studio rules 6, 9, 12, 13.

## Finding that changes the row wording
The row says "using the market `requires` lookup". `conceptsOf` in `ccis-market.js` (line 147) gives `requires: []` for an analytics package (B15a), so `requirersOf` never finds one. Changing that would alter the market index format and regenerate `market/` and `market-ecosystem/`: too big and not needed. ED-131 (new): E2 reads each analytics package's input concepts from its own file, the same way the binder does (`${input.element}.${kebab(input.field)}`, `ccis-bind.js` line 102), and the pathway's concepts from the market entries of its member elements (`provides` plus `requires`). `requirersOf` is not used. If you want the index to carry analytics concepts instead, say so and I add a separate CCIS row.

## What to build
In `ccis-app-catalogue.js` (87 lines now), one export, about 50 lines, pure:

`analyticsForPathway({ market, pathwayKey }) -> { ok:true, pathway:{id,version}, concepts:[...], rows:[...] } | { ok:false, sentence }`

- Same refusal sentences as `compatibilityFor` (no market, no key, not found).
- Pathway concepts: for each `references` item of the pathway's index entry, take the entry of that id and version; an element entry gives its `provides` and `requires`; an element-group entry gives the same for each of its own `references` (one level). Sorted, unique. An entry without the two members adds nothing (not declared).
- Candidates: the highest version of each `analytics-package` id in the market, status not blocked (reuse `BLOCKED` logic as in `heldFromMarket`; do not import it if not exported, copy the one list and keep a test equal).
- One row per candidate, sorted by id: `{ id, version, listed: 'required'|'optional'|null, inputs:[concept], missing:[concept], filter: 'fits'|'partial'|'no-overlap', staticOutcome, reasons:[{reason,meaning}] }`.
  - `fits`: every input concept is in the pathway concepts; `partial`: some; `no-overlap`: none or no inputs.
  - `staticOutcome`: `resolveStaticCompat` (E1) on a copy of the pathway whose `analytics` lists the candidate as `optional` when it is not already listed (never mutate input). Take that package's outcome. Reasons come from its findings through the existing `MEANING` map (unknown reason gives the existing unrecognised sentence).
  - `fits` never means "may run": the row carries no `policy` and no `mayRun`.
- Concept text and ids are plain strings; the view (E3) escapes them.

Do not edit `compatibilityFor`, `catalogueModel` or `ccis-market.js`. If it cannot be done without that, STOP and split (E2a).

## Files to read at build (5 max)
`ccis-app-catalogue.js` (all); `ccis-market.js` lines 143 to 156 and 268 to 300; `ccis-app-import-report.js` lines 1 to 20; `test/ccis-app-catalogue.test.js` lines 1 to 40 (market setup); `ccis-compat.js` last 35 lines (`resolveStaticCompat`).

## Files to change
Edit `ccis-app-catalogue.js`. New `test/ccis-app-catalogue-pathway.test.js` (at most 8 cases, synthetic market built in the test from the snake examples plus one hand-made analytics package; copy helpers). Mirror row `ECO-E2` in `CCIS_TASK_TRACKER.md`. No CHANGELOG edit. No `index.html` rebuild (E4 wires it; if a test pins the bundle hash, stop and say so).

## Tests (hand-calculated)
1. Package whose inputs are all in the pathway's concepts: `fits`, listed as in the pathway.
2. Package with one input outside: `partial`, `missing` names it.
3. Package on another element: `no-overlap`.
4. A package not listed by the pathway still gets a `staticOutcome` from the copy; the input pathway object is unchanged (frozen input).
5. Two versions of one id: one row, highest version.
6. Blocked-status package: no row.
7. No market, no key, unknown key: the three sentences; same input twice gives equal bytes.
8. Concept lists ignore an entry without `provides`/`requires`; no row has `policy` or `mayRun`.
Safety: `ccis-compat*.test.js`, `ccis-app-catalogue.test.js`. jsdom view tests need `npm ci` (they fail without it, as at baseline). At most 3 breakage checks (for example: use `requirersOf`; drop the copy and mutate; show `fits` as runnable).

## Size guard
1 module edit (about 50 lines, under 140 total), 1 test. No new module, no dependency. Node 22.

## Safety notes
No patient value, no clock. A filter result says which definitions line up with a pathway, never that anything may run (standing rules 4 and 6). Synthetic fixtures only.

## Decisions on build
ED-131 (above). ED-132: pathway concepts come from market index entries (ids and codes only); an undeclared entry adds none, so an old index shows `no-overlap` rather than a guess.
