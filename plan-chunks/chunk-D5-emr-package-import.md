# Chunk D5: pure `package-import.js`, elements to set proposals

Prototype. Synthetic data only. Not for clinical use. EMR repo. Needs: D2 (DONE), C16 (DONE). Next: D5a (pathway and concept map), then D6. Decisions: ED-80, ED-81, ED-82 (new working choices below). Rules: ED-9, ED-17, Studio rules 5, 6, 9; `docs/PACKAGE-DESIGN.md` sections 7 and 8.

## Split (size rule)
The design has two halves. D5 (this row): read and verify a bundle, convert elements to EMR set proposals, report blockers. D5a: the pathway proposal, the concept map and the concept-owner blocker. D6 then needs D5a.

## Probe result (real files)
- `bundle-import.js` is the pattern: pure, CommonJS, proposals plus blockers, text never cut, every proposal `draft: true`.
- CCIS modules are ES and vendored under `vendor/ccis/` (ED-77): load by `await import(pathToFileURL(...))`. `ccis-compile.js` exports `canonicalize(doc)` (returns `{ok, text}`) and `checksumOf(text)` which gives `sha256:<64 hex>`.
- FINDING (ED-81): CCIS checksums carry the prefix `sha256:`, but migration 035 (D4) allows only bare hex in `source_checksum`. D5 outputs the bare hex (prefix stripped); the CCIS form is kept only for the comparison.
- `sets.js` `validateDefinition` (lines 31 to 80) is the one rule set for a set definition. D5 calls it on every proposal, so a proposal D7 could not create is a blocker now.
- Not read (ED-80): the Marketplace `docs/PUBLISHING.md`. The bundle shape below is therefore a working choice to reconcile when the Studio writes bundles (phase F).

## What to build
`package-import.js` (about 200 lines), CommonJS, `async function parsePackage(bundle)`; also `module.exports.LIMITS`.
1. Input (ED-80): `{ format: 'ccis-package-bundle/1', artefacts: [ { checksum: 'sha256:...', document: <artefact JSON> } ] }`. At most 60 artefacts, 1 MB of canonical text per bundle. Anything else is a hard `PackageImportError` (like `BundleImportError`).
2. Verify each artefact: `canonicalize(document)` then `checksumOf` must equal `checksum`; mismatch is a blocker on that artefact and it is not converted. Two artefacts with the same id and version: blocker.
3. Convert each `contextual-element` to a set proposal by the table in PACKAGE-DESIGN section 7 (slug from id, title, desc, `citation` at most 500, field id from `x-emrFieldId` else `key`, type map, one unit, `repeat`, `required`, `derived`, `code` to `select` with option display texts in order from the bundled terminology package, `concept` to a plain key string per ED-78). Add `source: { artefactId, version, checksum (bare hex) }` for D4.
4. Blockers (each `{ artefact, path, code, message }`, no values copied, text never cut): more than one unit; `cardinality.max` above 1; `code` field with no resolvable value set; slug or field id invalid for the EMR; concept code system other than `local`; element over 200 fields; `validateDefinition` refusal; any text that is not plain (contains `<`, `>`, control characters, or a URL scheme) in a label, title, description or option.
5. Output `{ ok, proposals: [...], blockers: [...], counts, bundleHash }`; `ok` only when `blockers` is empty. Same input, same output.

## Files to read
`bundle-import.js` lines 1 to 36 and 120 to 157; `sets.js` lines 28 to 80; `vendor/ccis/ccis-compile.js` lines 198 to 230; `docs/PACKAGE-DESIGN.md` section 7.

## Files to change
New: `package-import.js`, `test/package-import.test.js`. Edit: `EMR_TASK_TRACKER.md` (mirror row `ECO-D5`). No route, migration or page.

## Tests (at most 8 cases, no database; fixtures are small hand-written synthetic documents built in the test, then checksummed with the vendored code)
1. A valid two-element bundle gives two proposals, `ok: true`, bare-hex source checksums.
2. A changed byte in one document is a checksum blocker; the other still converts.
3. Two units, `max` above 1, a `code` field without a value set: each a named blocker.
4. Hostile text (`<script>`, `javascript:`, control character) in label, title and option: blockers, nothing echoed raw in `message`.
5. A non-`local` concept system is a blocker; a `local` concept becomes a plain key.
6. Slug and field id mapping (`core.vitals` to `core-vitals`, `x-emrFieldId` wins); an invalid result is a blocker.
7. A proposal that `validateDefinition` refuses (number inside) is a blocker; no proposal contains a number.
8. Same input twice gives identical output; wrong `format`, 61 artefacts or oversize is a hard error.
At most 3 breakage checks (skip the checksum compare, drop the unit blocker, let `<` through).
Run these plus `vendor-ccis.test.js`, `bundle-import.test.js`, `sets.test.js`.

## Size guard
1 module (about 200 lines, STOP and split further if over 260), 1 test. No new dependency. Do not call the CCIS validator here: the Marketplace CI already did, and the importer checks its own limits (a later row may add it).

## Safety notes
Package text is untrusted. No code is verified or invented; `local` keys are identity only (ED-7). Missing stays absent. All demo content (ED-2).

Context impact: reads about 12 KB, adds about 12 KB.
