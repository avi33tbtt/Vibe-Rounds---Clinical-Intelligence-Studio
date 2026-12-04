# Chunk U3.3b: CCIS first-run card (split into b1 to b5)

Prototype. Synthetic data only. Not for clinical use. Docs only: this file changes no code. Repo for every sub-row: **CCIS only** (clone nothing else; the sample data is already in `ccis-sample.js` from U4.2b).

## Why the row was split, and what I found
The old row was one session of work: a card function, the load screen, page wiring plus a rebuild of `index.html`, the case screen, and four more empty sections. It is now five rows of one job each. Findings from reading CCIS (sizes in lines):
- The only screen that **loads** a library is `ccis-app-market-view.js` (100 lines). Its text "Ready. No shared library is loaded and nothing has been run." is `READY` there; the same sentence is also in `ccis-app.js` line 106 (status line) and in `ccis-app-remote-view.js` (the Marketplace screen). The card goes on the **folder screen only**; the Marketplace screen and the status line are left alone (tests quote them).
- Its load path (`input` change handler) builds `[{path, text}]` and calls `loadFromFiles`. The sample's `libraryItems(id)` returns exactly that shape, so the button reuses **the same function and the same `showMarket` / `showRefusal`**. No new loader, so every check still runs.
- CCIS keeps no work file, so the Studio gap ("loading the sample replaces your work without a warning") does not exist here.
- The "empty sections" are: case snapshot (`ccis-app-import-view.js`, text `No case snapshot is loaded.`), selector (`Nothing has been run.`), run, results, clinician. Only the case screen can load something; the others only need a one-line pointer.
- Building the page grows `index.html` by about 190 KB (the sample data). Only rows that change page code run `npm run build:app`.

## Rows (one per session; do them in order)

**b1 (S) Card function, no screen.** New `ccis-app-first-run.js` (at most 40 lines): `firstRunCard({ el, text, sample, buttonText, onLoad })` returns a `div` with one sentence, the label "Sample data, synthetic" (from `sampleInfo`) and one primary button; returns `null` when `sample` is missing, so a screen without a sample shows nothing. DOM only through the passed `el` (see `ccis-app-dom.js`). New `test/ccis-first-run.test.js` (5 cases, jsdom as in `test/ccis-app-catalogue-wire.test.js`): content; click calls `onLoad` once; no `sample` gives `null`; hostile title stays text; no storage, network, clock or randomness. Read: `ccis-sample.js`, `ccis-app-dom.js`. Do not touch any screen or run the build.

**b2 (S) Load screen.** `ccis-app-market-view.js` only: optional `sample` option (`{ id }`); the button calls `loadFromFiles(libraryItems(id))`; split the `change` handler so the file path and the button path share one `apply(outcome)` (keeps the `ticket` check). Card shows while nothing is loaded; hides after a good load; returns after **Clear** or a refusal. New `test/ccis-first-run-market.test.js` (6 cases: shown only with a sample; button result equals the real loader's result for the same items; hides after load; back after Clear; back after a refusal (use a tampered item); folder picker still works). Run only this file, `test/ccis-app-catalogue-wire.test.js` and `ccis-app-market*` tests. No build yet.

**b3 (S) Page wiring and build.** `ccis-app.js`: pass `sample: { id: 'dm-ckd' }` when mounting the folder view (line 212). Run `npm run build:app` (regenerates `index.html`, says so) and `npm run accept`. Test: extend `test/ccis-first-run-market.test.js` with one built-page case (network and storage cut): the button loads the library and the status line says "Shared library loaded: 22 entries." Run `build:app --check`, accept, the file itself, and `test/ccis-app-build.test.js`. Chrome tests are not run (they fail on the untouched repo here).

**b4 (S) Case screen.** `ccis-app-import-view.js` (about 80 lines; read the first 40 and `NONE`): when a library is loaded and no case is, show the card "Load the sample case" that calls `importEnvelope(JSON.parse(caseText(id)), market)` through the **same function the file picker uses**. Needs the library from b3 (the card says so in one sentence when it is missing). New `test/ccis-first-run-import.test.js` (5 cases: needs library; result equals the real importer's; nothing rejected, unmapped or ambiguous for the sample; hostile text stays text; Clear brings the card back). Then `npm run build:app`.

**b5 (S) Pointers in the other empty sections.** `ccis-app-selector-view.js`, `ccis-app-run-view.js`, and the "none" states in `ccis-app-results.js` and `ccis-app-clinician.js`: replace the bare empty sentence with the same sentence plus **one pointer line** ("Load the built-in sample at the top of the page to see this screen with data."). Text only, no new button, no new data path. Check old tests that quote the sentences (`grep -rn "Nothing has been run" test`) and keep the old sentence as the first half so they still pass. Extend `test/ccis-app-display-names.test.js` (no old words). Then `npm run build:app`, accept, and tick U3.3b. U3.3 is ticked only when U3.3c (EMR) is also done.

## Per-session rules (keep it cheap)
Clone **only** CCIS. Read only the files named in the row. Run only the new test, the tests the row names and the build checks it names. Do **not** run the full CCIS suite (about 2,060 tests). One zip, `ccis-changes.zip`, with `CHANGES.txt`, plus the Studio plan zip. Tick the row in `INTEGRATION_UX_PLAN.md` and add one Progress log line.

## Size guard
New files at most 90 lines. If a row would pass that, stop and split again. No new dependency. No browser storage. Banner untouched. Wording stays `draft-unreviewed` (U2.2, U2.6).
