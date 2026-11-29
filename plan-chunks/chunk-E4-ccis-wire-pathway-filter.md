# Chunk E4: wire the pathway filter view into the page (tracker E4)

Prototype. Synthetic data only. Not for clinical use. Repo: CCIS. Needs: E3 (DONE, on `main`). Next: E5 (first analytics package). Rules: CCIS `plan-chunks/01-core.md`, ED-20, D-063 (no inline handlers, no storage, no network); Studio rules 9, 12, 13.

## What exists
`ccis-app.js` (260 lines) mounts the views, keeps small state objects (`cat` at line 34) and refreshes the compatibility view through `refreshCatalogue()` (line 64), which every market, import and selector change already calls. `ccis-app.template.html` has one `<section>` per view (`#compat` at line 21). `scripts/build-app.js` bundles with esbuild into one inline script and writes `index.html` with a CSP hash; `--check` rebuilds in memory and fails on any difference. `window.ccisApp` exposes one `...State()` per view (line 249).

## What to build (small edits)
- Template: add `<section id="pathfilter"></section>` after `#compat`.
- `ccis-app.js`: import `mountPathwayFilterView` (E3) and `analyticsForPathway` (E2); a state object `pf = { shown: false, rows: 0, visible: 0, filter: 'all' }`; mount on `#pathfilter` when present (guarded like the others), declared before any mount; a small `refreshPathwayFilter()` that calls `analyticsForPathway({ market, pathwayKey: selectorView?.selectedPathwayKey() ?? null })` and then `show(result)` or `showSentence(result.sentence)`; call it from `refreshCatalogue()` (so every existing trigger covers it). No context is read: the filter never uses patient data. Add `pathwayFilterState: () => ({ ...pf })` to `window.ccisApp`.
- Rebuild `index.html` with `node scripts/build-app.js`; `--check` must pass.
- Decision ED-134: the filter has its own section `#pathfilter` below the compatibility view; the compatibility view, its state and its tests are unchanged.

## Files to read at build (5 max)
`ccis-app.js` lines 30 to 70, 112 to 125 and 245 to 260 (`sed -n`); `ccis-app.template.html` lines 10 to 30; `test/ccis-app-catalogue-wire.test.js` lines 1 to 100 (jsdom over `index.html`, helpers to copy); `ccis-app-pathway-filter-view.js` lines 25 to 40 (state shape); for pin failures use `grep -n`, not full reads.

## Files to change
Edit `ccis-app.js`, `ccis-app.template.html`; regenerate `index.html`. New `test/ccis-app-pathway-filter-wire.test.js` (at most 8 cases, helpers copied). Expected pin edits, at most 3, one line each: the list of `window.ccisApp` members, the list of template section ids, and any pinned bundle byte count or hash. If more than 3 tests need edits, or a pin is not a one-line change, STOP and split (E4a). Mirror row `ECO-E4` in `CCIS_TASK_TRACKER.md`. No CHANGELOG edit.

## Tests (jsdom over the committed `index.html`, scripts run)
1. Start: `#pathfilter` shows "No pathway chosen yet."; state `shown` false.
2. Load the real `market/` folder, choose `snake.documentation-path@0.1.0`: 2 rows (the two snake packages), both `no-overlap` (its elements declare no concepts, ED-132); count line says 2 analytics packages.
3. Change the select to "Inputs line up": 0 visible; back to All: 2 visible.
4. Load an envelope after that: the filter result is unchanged (no context used).
5. Reset or replace the market: the filter returns to the start sentence.
6. Compatibility view state and text are the same as before the wiring (compare with `catalogueState()`).
7. No row text contains "Can be run"; the page has no inline handler attributes.
8. `index.html` matches `node scripts/build-app.js --check`.
Safety: `ccis-app-*.test.js` and `ccis-compat*.test.js` all green (368 now plus the new file). At most 3 breakage checks (skip the call in `refreshCatalogue`; pass the context; leave the template section out).

## Size guard
About 15 lines in `ccis-app.js`, 1 template line, 1 regenerated file, 1 new test, at most 3 pin edits. No new module, no dependency. Node 22.

## Safety notes
The filter makes no network request and stores nothing. It uses the market only, never a patient value. The page keeps its CSP (hash changes with the bundle). Synthetic fixtures only.

## Decisions on build
ED-134 (above).
