# Chunk F28: publish view with a real Blob download (Studio repo)

Prototype. Synthetic data only. Not for clinical use.

## What to build (1 module, 1 test)
New `src/publish-view.js`, about 100 lines, drawn like `validate-panel-view.js` (vendored `ccis-app-dom.js`, `textContent` only, no HTML parsed). Not wired: F29 puts it on the page.

- `publishFiles(bundle, packageResult = null)` is pure. From an ok F27 bundle it returns `[{ name, path, text, kind }]`:
  - `index.json`, text `indexText({ index: { entries: bundle.entries } })` (the vendored CCIS function; the new entries only, as the Marketplace merges a market change);
  - one `artefacts/<id>/<version>.json` per entry, text from `bundle.files[e.path]` (path used as given by the publisher);
  - when `packageResult.ok`, `ccis-package-bundle.json` (F27a `text`), kind `emr`.
  A bundle that is not ok gives `[]`.
- `renderPublishView(document, { result, packageResult, download })` draws: the fixed sentence of the result (`BUNDLE_SENTENCES`), a table of the files (name, kind, characters, checksum of the text), the manifest checksum, one Download button per file and one Download all button (files in order, one after another). Refused or empty results show the sentence and the per-artefact rows (key, outcome, code) with no buttons.
- `download(file)` defaults to a real Blob download on `document.defaultView` (`new Blob([text], { type: 'application/json' })`, object URL, a temporary `a` with `download` set to the file's last path part, click, revoke). The test injects it; one case stubs `URL.createObjectURL` to see the real default run.
- A browser cannot download a folder and no zip dependency is allowed (protocol 13), so the download is these separate files. The pull request step says to place them as `index.json` and `artefacts/...` in a folder (F29 documents it).

## Files to read (5 at most)
This tracker; `plan-chunks/01-core.md`; `src/publish-bundle.js` (result shape, `BUNDLE_SENTENCES`); `src/package-bundle.js` (result shape); `src/workspace-file.js` and `test/validate-panel-view.test.js` (patterns only).

## Files to change
New: `src/publish-view.js`, `test/publish-view.test.js`. Edit: `CHANGELOG.md`, tracker rows, `DECISIONS.md` (ED-182: files not folder; the EMR file is offered beside them). No page change, no dependency, no index.html change.

## Tests (at most 8 cases, jsdom)
1 an ok bundle lists `index.json` first, then artefact files in entry order, with character counts. 2 `index.json` text parses and its entries equal the bundle entries. 3 file texts equal `bundle.files` byte for byte. 4 the package file is listed only when `packageResult.ok`. 5 a refused result shows the sentence and rows, no buttons. 6 Download calls `download` with that file; Download all calls it once per file, in order. 7 the default download makes a Blob of the exact text and names the file by its last path part (stubbed `URL`). 8 hostile ids and names appear only as text (no elements created, no `innerHTML`).

## Tests to run
New test, then `node --test` and `npm run build:check`. At most 3 breakage checks: index built from all market entries instead of the new ones (case 2); file order changed (case 1); Download all skips the last file (case 6). Restore each.

## Size guard
Module about 100 lines. If the default Blob download needs more than the lines above, STOP and split F28a for it.

## Safety notes
Nothing is sent or published; the page says a pull request on the Marketplace does that. Artefact text is untrusted: it is written only as file contents and shown through `textContent`. Checksums prove bytes, not the publisher (signing is G4). No FHIR (ED-20).

## Context impact
F29 mounts this view after Build in the publish section of the page and documents the pull request step.
