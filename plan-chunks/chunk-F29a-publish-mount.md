# Chunk F29a: publish mount (Studio repo)

Prototype. Synthetic data only. Not for clinical use.

## Why this row exists
F29 (wire publish, document the pull request step, rebuild) was over the size guard: `studio-app.js` is 159 of 160 lines, so the page cannot take another mount without a refactor, and a mount, a refactor and docs are three separate pieces. Split: F29a (this mount, jsdom only), F29b (move the page mounts out of `studio-app.js`), F29c (publish on the page, docs, built-page test). Same shape as F16 and F19.

## What exists
- `src/publish-bundle.js` (F27): `buildPublishBundle({ workspace, catalogue, keys })`.
- `src/package-bundle.js` (F27a): `buildPackageBundle({ bundle, catalogue })`.
- `src/publish-view.js` (F28): `renderPublishView(document, { result, packageResult, download })`.
- Mount pattern: `src/composition-mount.js` (`mountComposition({ document, root, getCatalogue, getWorkspace, say, onSave })` returns `{ refill }`).

## What to build (1 module, 1 test)
New `src/publish-mount.js`, about 50 lines: `mountPublish({ document, root, getCatalogue, getWorkspace, say, download })` returns `{ refill, clear }`.
- Draws one button, Build publish bundle, and a result area. A click builds from the workspace and catalogue at that moment: `buildPublishBundle({ workspace, catalogue })` (every publishable artefact in the workspace; no key choice in this version, ED-184), then `buildPackageBundle` when the bundle is ok. The result area is replaced with `renderPublishView` (`download` is passed through; default is the real Blob download).
- `say` gets the bundle sentence and, when ok, "Built from N workspace artefacts. Build again after any change." The files shown are what was built then; they are not refreshed by later edits.
- `refill()` (called when the catalogue changes) and `clear()` empty the result area, so a result built against an old catalogue is not left on show.
- A package sentence is shown when the bundle is ok but the package file was refused (its fixed sentence only).

## Files to read (5 at most)
This tracker; `plan-chunks/01-core.md`; `src/composition-mount.js`; `src/publish-view.js` (signature only); `test/composition-mount.test.js` lines 1 to 45 (harness).

## Files to change
New: `src/publish-mount.js`, `test/publish-mount.test.js`. Edit: `CHANGELOG.md`, tracker rows, `DECISIONS.md` (ED-184). No page change, no dependency, `index.html` unchanged.

## Tests (at most 8 cases, jsdom, injected `download`)
1 before a click the area is empty and no file is listed. 2 a workspace with elements and a pathway: the click lists `index.json` and the artefact files and the EMR package file. 3 an empty workspace says nothing to publish and lists no files. 4 a refused artefact shows the sentence and rows, no buttons. 5 a pathway whose elements are only in the catalogue: the package file includes them (F27a). 6 a bundle whose package is refused (injected small limit through a catalogue with too many artefacts is not needed: stub by a pathway with an element in neither place) shows the package sentence and still lists the market files. 7 `refill` and `clear` empty the area; a second click rebuilds from the new workspace. 8 hostile strings in names and ids appear only as text; nothing is stored or sent.

## Tests to run
New test, `publish-view`, `package-bundle`, `publish-bundle`, then `node --test` and `npm run build:check`. At most 3 breakage checks: build from a stale workspace copy taken at mount (case 7); skip the package step (case 2); `refill` that does nothing (case 7). Restore each.

## Size guard
Module about 50 lines. If it passes 70, STOP and split the result drawing out.

## Safety notes
Nothing is published, sent or stored; the files are built in memory and downloaded only on a click. Untrusted text moves through `textContent` and file contents only. No FHIR (ED-20).

## Context impact
F29b makes room in `studio-app.js`; F29c adds one template section and one mount call for this module, and the pull request step doc.
