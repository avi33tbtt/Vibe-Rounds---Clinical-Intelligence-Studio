# Chunk E3: pathway filter view (tracker E3)

Prototype. Synthetic data only. Not for clinical use. Repo: CCIS. Needs: E2 (DONE). Next: E4 (wire into the page). Rules: CCIS `plan-chunks/01-core.md`, ED-20; Studio rules 6, 9, 12, 13; CCIS D-063 (createElement and textContent only, no inline handlers, no storage, no network).

## Why
E2 gives `analyticsForPathway` rows (`fits`, `partial`, `no-overlap`, static outcome, reasons). E3 shows them. It is a new view beside the existing compatibility view, which stays as it is, so none of its tests change.

## What to build
New module `ccis-app-pathway-filter-view.js`, about 75 lines, imports only `ccis-app-dom.js` (`makeDom`), `ccis-app-catalogue.js` (nothing new: take the E2 result as a plain argument; no import needed unless for the label map) and `OUTCOMES`, `PREVIEW_BANNER` from `ccis-compat.js`.

`mountPathwayFilterView({ document, root, onState }) -> { show(result), showSentence(s), reset() }`

- Start state: heading "Analytics for the pathway" and the sentence "No pathway chosen yet."
- `show(result)` takes the `analyticsForPathway` result (`ok: true`). Draws: the preview banner; one line "Pathway <id> <version>: <n> concepts, <m> analytics packages."; one fixed sentence "This lists which analytics inputs line up with the pathway. It does not check data and does not allow a run."; a `select` (aria-label "Filter analytics") with options All, Inputs line up, Some inputs missing, No inputs line up; then one `details` per row: summary `<id> <version>: <filter label>, <static outcome label>`; lines "Listed by the pathway as required|optional" or "Not listed by the pathway"; lists "Inputs", "Missing", "Reasons" (reason id and meaning, cap 50 then "and N more"). Changing the select hides rows that do not match (the `hidden` attribute); no re-fetch.
- Unknown `filter` or `staticOutcome` values show "Unrecognised" and count under All only. Unknown never reads as "lines up".
- No "Can be run" wording anywhere, no `mayRun`.
- `showSentence` draws the refusal paragraph (the E2 sentences). `reset` returns to the start state.
- `onState({ shown, rows, visible, filter })` after every change; nothing stored.

## Files to read at build (5 max)
`ccis-app-catalogue-view.js` (73 lines, pattern to copy); `ccis-app-dom.js` lines 1 to 30 (allowed tags include `select`, `option`, `details`); `ccis-app-catalogue.js` lines 95 to 139 (the E2 result shape); `test/ccis-app-catalogue-view.test.js` lines 1 to 40 (jsdom setup); `test/ccis-app-catalogue-pathway.test.js` lines 1 to 25 (synthetic market helper to copy).

## Files to change
New `ccis-app-pathway-filter-view.js` and `test/ccis-app-pathway-filter-view.test.js` (at most 8 cases, helpers copied, no imports between tests). Mirror row `ECO-E3` in `CCIS_TASK_TRACKER.md`. Not wired: no page, build or `index.html` change (E4). If the bundle scan or build test lists app modules and fails on a new file, STOP and say which pin to edit.

## Tests (jsdom, hand-calculated)
1. Start state: fixed sentence, `shown` false.
2. `showSentence` draws one refusal paragraph; `reset` clears it.
3. A synthetic result of three rows (fits, partial, no-overlap): three `details`, summaries read as hand-written, counts in the line.
4. Choosing "Inputs line up" hides the other two; choosing All shows three; `onState.visible` follows.
5. Hostile strings in id, version, concept and reason (`<img src=x onerror=1>`, `"><script>`): no `img`, `script` or `[onerror]` node exists; the text appears literally.
6. 60 reasons on one row: 50 shown plus "and 10 more".
7. Unknown filter and outcome values show "Unrecognised" and never "line up".
8. No text contains "Can be run" and no node has a `hidden` row on first draw; banner present; no inline handler attributes.
Safety: `ccis-app-catalogue*.test.js`, `ccis-app-dom.test.js`, `ccis-app-bundle-scan.test.js`. jsdom now runs here (`npm ci` worked). At most 3 breakage checks (set `innerHTML`; drop the hidden toggle; treat unknown as fits).

## Size guard
1 new module under 100 lines, 1 test. No dependency. Node 22. STOP and split if it needs a second module or edits the existing view.

## Safety notes
Ids, concepts and reason text are untrusted: textContent only (standing rule 9). The view never says a package may run (rules 4 and 6). Synthetic fixtures only.

## Decisions on build
ED-133: the pathway filter view is a separate module from the compatibility view, so the existing view, its tests and the page stay unchanged until E4.
