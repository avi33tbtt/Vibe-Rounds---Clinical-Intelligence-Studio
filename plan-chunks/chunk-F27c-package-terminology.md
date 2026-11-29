# Chunk F27c: the EMR package file carries a terminology package (Studio repo, model only)

Prototype. Synthetic data only. Not for clinical use. Needs: F27b, G3 (probe done). Next: F27d (page), then G3a. Reason: ED-198 and `plan-chunks/chunk-G3-emr-half-split.md` (the EMR reads value sets only from a `terminology-package` in the same bundle, `package-import.js` lines 120 to 123).

## What exists
`src/package-bundle.js` (65 lines): `buildPackageBundle({ bundle, catalogue, limits })` collects the bundle artefacts, adds pinned elements from the catalogue, sorts by id then version, checks the 60 and 1 MB limits, returns `{ ok, bundle, text }` or a fixed refusal (`PACKAGE_SENTENCES`). `test/package-bundle.test.js` is at 8 cases, so the new cases go in a new file. The CCIS source package is `ccis/examples/ecosystem/ecosystem.local-terms.terminology-package.json` (4 value sets); the Studio does not vendor it, the author supplies it as a file (F27d).

## What to build (1 module edit, 1 new test file)
Edit `src/package-bundle.js` (at most 90 lines after). New optional argument `terminology`: the file text of one CCIS document, or `null` (default). With `null` nothing changes: same text, byte for byte.
- Parse the text. Not JSON or not an object: refuse `terminologyUnreadable`. `manifest.type` is not `terminology-package`: refuse `terminologyType`.
- Add it to the item map under `id@version` before the sort, so it is sorted with the others (this replaces "appended last" in the G3 chunk; the EMR reader gathers value sets before it reads elements, so order does not matter). If the same `id@version` is already in the bundle or came from the catalogue, keep that one and add nothing.
- After the pinned elements are in: every `contextual-element` document in the set (fields and `modules[].fields`) whose field has `binding.valueSet { id, version }` must find `id@version` in the package's `valueSets`; otherwise refuse `valueSetMissing`. Not checked when `terminology` is `null` (today's behaviour, the EMR then reports it).
- The package counts toward the 60 artefacts and the byte limit. Checksum is as for the others: `checksumOf(canonicalize(document).text)`.
- New fixed sentences for the three refusals; they quote no id, no text, no count of the author's words.

## Files to read (4)
This tracker; `plan-chunks/01-core.md`; `src/package-bundle.js`; `test/package-bundle.test.js` lines 1 to 31 (helpers). Fixture: `test/fixtures/ecosystem/dm.core.element.json` (field `dmType` names value set `ecosystem.dm-type@0.1.0`).

## Files to change
`src/package-bundle.js`; new `test/package-terminology.test.js` (about 90 lines, inline synthetic package, no new fixture, so the `MANIFEST.json` count test is untouched). `index.html` is rebuilt (the module is in the built page); no other module; no dependency. `src/publish-mount.js` stays as it is (F27d passes the text).

## Tests (at most 8 cases)
1 with a package that holds the value set: ok, the package is in `artefacts`, sorted by id, its checksum equals `checksumOf(canonicalize(document).text)`. 2 `terminology` null or omitted: text identical to the F27a result, even when an element names a value set. 3 a document that is not a `terminology-package` is refused. 4 unreadable text and a JSON array are refused. 5 an element names a value set the package lacks: refused; the sentence quotes no id. 6 the same `id@version` already in the bundle is not added twice. 7 the package counts toward injected limits (`artefacts`, `bytes`). 8 inputs are not changed; hostile text in the package never appears in a sentence; same input gives the same text.

## Tests to run
New test; `test/package-bundle.test.js`; `test/publish-mount.test.js`; `test/publish-view.test.js`; `test/source-sweep.test.js`; `npm run build:check`. At most 3 breakage checks: skip the value-set check (case 5); skip the type check (case 3); leave the package out of the limits (case 7). Restore each.

## Size guard
Module 90 lines, test about 90. STOP and split if over (F27c1: parse and add; F27c2: value-set check).

## Safety notes
The package is untrusted text: it moves only as parsed canonical JSON; sentences are fixed. Nothing is sent or stored. The real CCIS file is checked by the EMR parser in G3a, not here (the EMR is not available in this repo's tests). No clinical wording is added (ED-2); value sets are the local demo ones.

## Context impact
F27d adds the file input; G3a commits the real Studio-built bundle into the EMR and checks it reads 0 blockers.
