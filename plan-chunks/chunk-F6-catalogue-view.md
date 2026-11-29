# Chunk F6: catalogue view and file input, jsdom test, not wired (Studio repo)

Prototype. Synthetic data only. Not for clinical use.

## Why this row exists
F5 gave a pure catalogue model. F6 is the screen part: a folder picker and grouped tables of what a market holds, built the way the CCIS market view is (CCIS `ccis-app-market-view.js`, row 3.8a). It is tested in jsdom and not wired into `index.html`: F7 wires it. Text from a market is untrusted (rule 9): it reaches the page only through `textContent`.

## Needs your OK before the build
One new devDependency: `jsdom`, pinned to an exact version, no `^`. Proposal: `31.0.1`, the pin CCIS uses. Say "OK jsdom" (or name another version). It is a test-only dependency: it never enters `index.html`. The lockfile is updated; you run `npm ci` after pulling. F1's scaffold test (case 3) lists the allowed devDependencies and changes from `{ esbuild }` to `{ esbuild, jsdom }`; that edit is part of this row.

## What to build (1 module, 1 test, 1 vendored file)
- Vendored DOM helper: add `ccis-app-dom.js` (1.3 KB, no imports) to `FIXED_ROOTS` in `scripts/vendor-ccis.js` and re-vendor at the SAME pinned commit (37 files, under the 40 guard, no CCIS code edited). It gives `makeDom(document)` with `el(tag, text, class)` and `text()`: an allow-listed tag set, a strict class pattern, text only through `textContent`. The Studio does not write its own.
- `src/catalogue-view.js`, no clock, network, randomness or storage:
  - `renderCatalogue(document, catalogue)`: returns a node with one `h3` per type group (from `listByType`) and a table per group (columns: ID, Version, Status, Checksum, Validation record, Warnings; a deprecated row says so in text, not only by colour), a count line, and the fixed notice "A loaded market is not a trusted market: a checksum shows the same bytes, not who published them or that they are safe. Validation records are software checks, not clinical safety." Empty market: one fixed sentence.
  - `renderRefusal(document, refusal)`: a box with `role="alert"`, the refusal id, its fixed sentence, the allow-listed detail lines, and "Nothing was loaded."
  - `mountCatalogueView({ document, root, onState })`: a heading, a directory input (`type=file`, `multiple`, `webkitdirectory`, `aria-label`), a Clear button, an `aria-live="polite"` result area. One `change` listener added with `addEventListener`, no inline handlers. It reads each picked file with `file.text()` into `{ path: file.webkitRelativePath, text }`, calls `loadCatalogue`, and renders. A ticket counter drops a late reply when a newer pick or Clear came first. Clear empties the view and the state. It keeps nothing: no browser storage, no network. `onState({ loaded, entries, refused, message, catalogue })` reports to the page; `catalogue` is given on success only.
  - Read-only: no button opens or edits an artefact yet (that is F8).

## Files to read (5 at most)
This tracker; `plan-chunks/01-core.md`; `src/catalogue.js` lines 14 to 53; CCIS `ccis-app-market-view.js` lines 17 to 110 (the mount and the change handler); `package.json`.

## Files to change
New: `src/catalogue-view.js`, `test/catalogue-view.test.js`. Edit: `scripts/vendor-ccis.js` (one root), `vendor/ccis/` (generated), `package.json` and `package-lock.json` (jsdom), `test/scaffold.test.js` (case 3), CHANGELOG, tracker row. At most 1 `DECISIONS.md` row. No build change: `index.html` stays as it is.

## Tests (at most 8 cases, jsdom)
Mount creates the input, Clear and an empty live region; picking a market built in memory (as in `catalogue.test.js`) renders one table per type in the model's order and `onState` says loaded with the entry count; a changed byte shows the refusal box (`role="alert"`, fixed sentence, "Nothing was loaded.") and no table; hostile strings in row fields given straight to `renderCatalogue` appear as text only (no element, no attribute, no class created); a second pick replaces the first and a slow first reply is dropped (ticket); Clear empties the view and reports not loaded; a deprecated row says deprecated in text; the source has no inline handler, `innerHTML`, `insertAdjacentHTML`, `document.write`, storage API, clock, network or randomness.

## Tests to run
The new test, `test/scaffold.test.js`, `test/vendor-ccis.test.js` and `node --test`. At most 3 breakage checks: set one cell with `innerHTML`; drop the ticket check; skip the loader (render from the raw index). Each must fail, then restore.

## Size guard
1 module (about 120 lines), 1 test, 1 vendored file, 1 dependency. If the module passes about 150 lines, STOP and split the refusal and notice text into F6a.

## Safety notes
No inline script or handler (the CSP forbids them). Escaping is by construction (`textContent`); F30 and F31 sweep every view again. Synthetic content only. No FHIR (ED-20).

## Context impact
F7 mounts this view in the page and rebuilds `index.html`; F8 and F14 take `catalogue` from `onState` to copy artefacts into the workspace.
