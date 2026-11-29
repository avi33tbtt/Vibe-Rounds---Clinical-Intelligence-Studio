# Chunk F27d: terminology package file input on the publish screen (Studio repo)

Prototype. Synthetic data only. Not for clinical use. Needs: F27c (DONE). Next: G3a (EMR). Reason: ED-198. F27c made `buildPackageBundle` take `terminology` (the file text); nothing on the page passes it yet, so a Studio user still gets an EMR file that lists value-set blockers.

## What exists
`src/publish-mount.js` (31 lines): `mountPublish` draws a "Build publish bundle" button and the F28 view; on click it calls `buildPublishBundle` then `buildPackageBundle({ bundle, catalogue })`. A refused package already shows its fixed sentence under the view. `src/concept-picker.js` lines 54 to 80 is the file-input pattern (`input.type = 'file'`, `f.text()` in a try, a note line). The page already mounts publish (F29c); no template change is needed.

## What to build (1 module edit, 1 new test file, 1 doc paragraph)
In `src/publish-mount.js` (at most 55 lines after):
- A file input (`accept` `.json`, `aria-label` "Terminology package file") and a note line, placed before the Build button.
- On change: no file chosen clears the choice. A file over `PACKAGE_LIMITS.bytes` (1,000,000) is refused by `f.size` before reading. Otherwise read `await f.text()` in a try; a failed read keeps the earlier choice. The text is kept in memory only (`let terminology = null`); nothing is stored.
- Fixed note sentences, quoting neither the file name nor its text: none chosen; chosen ("Build again to use it."); too large; could not be read. The file's validity is not judged here: F27c refuses at Build with its own fixed sentence, shown by the existing line.
- Build passes `terminology` to `buildPackageBundle`. `refill` and `clear` empty the result area only; the chosen file stays until the person changes it.
- `docs/PUBLISH-TO-MARKETPLACE.md`: one paragraph. The EMR file `ccis-package-bundle.json` needs the CCIS terminology package (`ccis/examples/ecosystem/ecosystem.local-terms.terminology-package.json` in the CCIS repo): choose it on the publish screen before Build; without it the EMR lists blockers for code fields. It is not published to the Marketplace (CCIS C15a stays locked).
- Rebuild `index.html`.

## Files to read (4)
This tracker; `plan-chunks/01-core.md`; `src/publish-mount.js`; `test/publish-mount.test.js` lines 1 to 40 (the jsdom setup, copy its helpers). Also the paragraph position in `docs/PUBLISH-TO-MARKETPLACE.md` (grep `package`).

## Files to change
`src/publish-mount.js`; new `test/publish-terminology.test.js` (`publish-mount.test.js` is at 8 cases); `docs/PUBLISH-TO-MARKETPLACE.md`; `index.html` (rebuilt). No dependency, no new module.

## Tests (at most 8 cases)
1 a chosen package then Build: the package row's download text parses to a file whose artefacts include one `terminology-package`. 2 no file chosen: same file as before F27c (no terminology artefact). 3 a file that is not a terminology package: the fixed F27c sentence shows, no package row, the market rows remain. 4 `text()` rejects: the "could not be read" note, the earlier choice kept. 5 a file over the size limit is refused before `text()` is called. 6 choosing no file after a good one clears it. 7 a hostile file name and hostile file text appear nowhere in the DOM text. 8 the built page has the input inside `#publish`, and no network call is made (the `forbidden` fetch pattern of `wire-publish.test.js`).

## Tests to run
New test; `publish-mount`, `wire-publish`, `publish-view`, `package-terminology`, `package-bundle`, `source-sweep`; `npm run build:check`. At most 3 breakage checks: do not pass `terminology` to the build (case 1); skip the size check (case 5); keep the choice when no file is picked (case 6). Restore each.

## Size guard
Module 55 lines, test about 100. STOP and split if over (F27d1: mount and cases 1 to 6; F27d2: page case, doc, rebuild).

## Safety notes
Text from the file is untrusted: it is parsed only by F27c, shown only through fixed sentences, never as markup. The file is read in the browser from a person's own choice; nothing is sent or stored. No clinical wording (ED-2).

## Context impact
After this row a Studio user can make the EMR file the EMR reads with 0 blockers. G3a then commits the Studio-built file into the EMR repo as a fixture.
