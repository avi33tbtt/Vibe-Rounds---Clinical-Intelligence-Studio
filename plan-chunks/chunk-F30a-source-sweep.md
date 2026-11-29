# Chunk F30a: source sweep and hostile-test coverage audit (Studio repo)

Prototype. Synthetic data only. Not for clinical use.

## Why this row exists
F30 asks for a hostile-string sweep over every model-fed view. About 20 views already carry their own hostile-string test, one case at a time. What is missing is a guard that keeps it true: nothing stops a later row from adding `innerHTML`, a network call or an unlisted view with no hostile test. F30 is split: F30a (this row: one guard test, no new module) and F30b (the dynamic hostile cases the audit shows are missing). F31 (file-fed views) needs F30b.

## What to build (1 test, no module)
New `test/source-sweep.test.js`, at most 8 cases, plain Node (no jsdom). It reads every `src/*.js` (not `vendor/`).
1. No unsafe sink in any source: `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `eval(`, `new Function`, `setAttribute('on…')`, `.on<event> =`, `srcdoc`, `importScripts`, `window.open`, `postMessage`, `document.cookie`.
2. No network or storage: `fetch(`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `sendBeacon`, `localStorage`, `sessionStorage`, `indexedDB`, `navigator.`.
3. `createElement` appears only in `src/publish-view.js` (the temporary download link, exactly one call), and `.href =` / `.src =` assignments appear only there, from the object URL it just made.
4. Every view or mount module (`src/*view*.js`, `*mount*.js`, `pathway-composer.js`, `rule-composer.js`, `check-panel.js`, `field-concepts.js`, `concept-picker.js`, `concept-report.js`) imports `makeDom` from `vendor/ccis/ccis-app-dom.js`; `page-mounts.js` is the one listed exception (it only calls the mounts).
5. Coverage audit: a table maps each of those modules to the test file(s) that exercise it (its own test file; `check-panel` to `wire-check`, `field-concepts` to `wire-concepts`). A module is covered when one of its test files holds a test whose title or body names `hostile`, `markup` or `onerror`. The test computes the uncovered list and asserts it equals the constant `UNCOVERED` written in the test (F30b empties it). Expected from the read on 2026-11-30: `concept-picker` (title does not say hostile; its body may be fine), `check-panel`, `field-concepts`. The row writes the true list it finds.
6. The sweep itself is checked: a fake source string containing each pattern is caught by the same function, so a broken pattern fails the test.

## Files to read (5 at most)
This tracker; `plan-chunks/01-core.md`; `test/catalogue-view.test.js` lines 105 to 130 (an existing source-scan case to reuse); `test/build-app.test.js` lines 35 to 50 (page checks, not repeated); one `ls` of `src` and `test`.

## Files to change
New: `test/source-sweep.test.js`. Edit: `CHANGELOG.md`, tracker rows. If a real sink is found in `src`, STOP: say which file and add it as a new row; do not change a view here. No dependency, no page change, `index.html` unchanged.

## Tests to run
New test, `catalogue-view`, `build-app`, then `node --test` and `npm run build:check`. At most 3 breakage checks: add `innerHTML` to a view (case 1); add `fetch(` to a model (case 2); add a view file with no test (case 5). Restore each.

## Size guard
One test file, about 100 lines. The pattern list stays in one constant.

## Safety notes
Reads source files only; changes none. A scan finds text patterns, not every possible leak, so F30b and F31 still run the dynamic cases. No FHIR (ED-20).

## Context impact
F30b adds the hostile cases the audit names; F31 sweeps the file-fed views.
