# Chunk F32: one real-Chrome smoke test (Studio repo)

Prototype. Synthetic data only. Not for clinical use.

## Why this row exists
jsdom cannot show three things: that a real browser enforces the page's strict CSP, that the real `File`, `Blob` and download paths work, and that the page makes no request except loading itself. F10a (workspace save) and F28 (publish download) left the real Blob download to this row. CCIS did the same in its row 3.10a (`test/ccis-app-browser.test.js`, `puppeteer-core` 25.18.1, no browser download).

## Dependency (needs your OK before the build)
`puppeteer-core` 25.18.1, exact pin (`--save-exact`), the same as CCIS, Apache-2.0, downloads no browser. One dependency, as the row allows. Say "OK puppeteer-core" and the next "do next" builds this row. The row also updates `package.json` and `package-lock.json` (you run `npm ci` after pulling).

## What to build (1 test file, no module)
New `test/studio-browser.test.js`, at most 8 cases, `node --test`, loads the committed `index.html` over `file://` in headless Chrome (no server, no network). Copy the Chrome lookup, launch and `openPage` helper from CCIS `test/ccis-app-browser.test.js` lines 1 to 60 (a copy, not an import). No Chrome: every case is skipped with one message when `CI` is unset; fails when `CI` is set (GitHub `ubuntu-latest` has Chrome). Launch with `--no-sandbox` only as root or in CI.
1. The page loads: title, banner text, the six sections, no console error, no CSP violation (`securitypolicyviolation` listener, as CCIS does).
2. The page makes no request except itself (request list holds only the `file://` page); none failed.
3. A market folder through the real folder input (Chrome file chooser; the test writes a tiny synthetic market to a temp directory with the vendored `ccis-market.js`): the catalogue lists it, Open puts the element in the editor.
4. Save workspace in real Chrome: set the download folder (`Browser.setDownloadBehavior` through a CDP session), click the button, read the file; its text equals `workspaceDownload` output for the same workspace; reopen it through Open workspace.
5. Publish: Build publish bundle, then Download for one file; the saved file name uses `__` for `/` (ED-183) and its text equals the shown checksum source.
6. One hostile workspace file (`<img src=x onerror=alert(1)>` in purpose, as F31 case 4) opened in real Chrome: no dialog, no `img`, no CSP violation, no script count change.
7. Temp directories removed in `after`.

## Files to read (5 at most)
This tracker; `plan-chunks/01-core.md`; CCIS `test/ccis-app-browser.test.js` lines 1 to 90; `test/file-fed-hostile.test.js` lines 1 to 60 (market and workspace helpers); `src/publish-view.js` lines 24 to 40.

## Files to change
New: `test/studio-browser.test.js`. Edit: `package.json`, `package-lock.json`, `CHANGELOG.md`, `README.md` (one line: set `CHROME_PATH`), tracker rows. `.github/workflows/ci.yml` needs no change (`CI` is set by GitHub). No page change, `index.html` unchanged.

## Tests to run
The new test needs Chrome. The build sandbox has none (checked 2026-11-30). If it still has none, the row writes the test, runs the rest of the suite, and sets the row `IN PROGRESS` (not `DONE`) with the note "not run in Chrome". You run `npm test` with Chrome (or push and see CI), then say "done F32". At most 3 breakage checks, only where Chrome ran: loosen `connect-src 'none'` in the build (case 1); change the download name (case 5); drop a banner (case 1). Restore and rebuild.

## Size guard
One test file, about 150 lines; one dependency; no module.

## Safety notes
Synthetic data only. No network, no screenshots, no other browsers. A passing smoke test is not a clinical or security review. No FHIR (ED-20).

## Context impact
F33 (acceptance, `dm-ckd` against the CCIS content) needs F32 `DONE` and C16.
