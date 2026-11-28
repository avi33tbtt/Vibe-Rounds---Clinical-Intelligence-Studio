# Chunk D19c: vendor the CCIS rule evaluator into the EMR (tracker D19c)

Prototype. Synthetic data only. Not for clinical use. Repo: EMR. Needs: D19 (DONE). Next: D19d, then D20 (needs D19d, D19c, D17). Rules: ED-11 (copy with a pinned commit and a staleness test), ED-77 (ES modules load only through `import()`), ED-110 (new, below), Studio rules 5, 6, 9, 13; EMR `emr-plan-chunks/01-core.md`.

## Probe result (real files, 2026-11-29)
- CCIS head is still `ccf64202be8bd4c345b8069471b0bc5ff98828bc`, the commit in `vendor/ccis/SOURCE.json` and `contracts/SOURCE.json`. So **no commit change**: the 22 vendored files stay byte for byte, and the two pins stay equal.
- `ccis-rules.js` (5.5 KB) imports `ccis-compile.js` (vendored) and `ccis-exec.js` (21.7 KB, imports only `ccis-compile.js`). `ccis-rules-bind.js` (3.1 KB, B14a) is what D20 needs to turn an envelope into `bound`; it imports `ccis-bind.js` (21.9 KB), which imports `ccis-exec.js`, `ccis-compile.js` and `ccis/validators/ccis-validators.js` (vendored).
- So the row text "add `ccis-rules.js`" is not enough: the import closure is four files (ED-110).
- `test/vendor-ccis.test.js` already has 8 cases (the file limit). Its case 2 hard-codes 22 files; case 4 lists the entry modules.

## What to build
1. Copy these four files from the CCIS repo root into `vendor/ccis/`, unedited: `ccis-rules.js`, `ccis-rules-bind.js`, `ccis-exec.js`, `ccis-bind.js`.
2. `vendor/ccis/SOURCE.json`: add the four paths and their SHA-256 (computed from the copied bytes). `commit`, `standard`, `source` unchanged.
3. `vendor/ccis/README.md`: replace the line "`ccis-rules`, `ccis-exec` and `ccis-bind` are not here yet (row D20)" with a line naming the four files and "the evaluator, executor and binder"; list the 26 files.
4. `test/vendor-ccis.test.js` (edit only, still 8 cases): case 2 says 26 files; case 4 entry list gains `ccis-rules.js` and `ccis-rules-bind.js`. No new case.
5. New `test/vendor-ccis-rules.test.js` (at most 8 cases, pure, no database): see Tests.

No change to `contracts/`, the server, a migration, a page, `package.json`, Dockerfile or CI. Nothing calls the new files yet (D20 does).

## Files to read at build
CCIS: `ccis-rules.js` lines 1 to 50; `ccis-rules-bind.js` lines 1 to 30; `test/ccis-rules.test.js` lines 1 to 30 (pack and bound fixtures to copy, synthetic). EMR: `vendor/ccis/SOURCE.json`, `vendor/ccis/README.md`, `test/vendor-ccis.test.js` lines 20 to 58.

## Tests (new file, at most 8; the 8th case runs only with `CCIS_DIR`)
1 every import in the four new files resolves inside `vendor/ccis` (only `node:crypto` is bare, as in case 3 of the old test). 2 the four load through `import()` and export `evaluateRulePack` and `bindRuleInputs`. 3 a tiny synthetic pack with an enabled parameter: the rule fires and the prompt holds record ids, never values. 4 the same pack with the parameter disabled or unknown: not evaluated, never read as false. 5 `bindRuleInputs` on a small context: found, missing and unknown states, by `local` concept code. 6 a wrong `expectedChecksum` is refused, nothing evaluated. 7 same input twice gives identical output (no clock, no randomness: `asOf` is the only time). 8 with `CCIS_DIR` set, the four copies equal the CCIS files byte for byte.
At most 3 breakage checks: change one byte of a copy (old case 1 fails), remove a file from `SOURCE.json` (old case 2 fails), point an import outside the folder (case 1 here fails). Run: the two vendor tests, `contracts-pin`, `rule-pack-import`.

## Size guard
4 copied files, 1 `SOURCE.json` edit, 1 README line, 1 test edit, 1 new test. No authored module. STOP and split if a copied file needs an edit or a fifth file is needed.

## Safety notes
All wording is synthetic demo content (ED-2). The files are never edited here: any change goes to CCIS first. Vendoring runs nothing: no rule is read, pinned or evaluated until D19d and D20.

## Context impact
Reads about 12 KB; adds about 53 KB of copied code (not read again) and about 5 KB of test.

## Decision (added to `DECISIONS.md` with this chunk)
ED-110: D19c vendors the import closure of `ccis-rules` (`ccis-rules`, `ccis-rules-bind`, `ccis-exec`, `ccis-bind`), not the single file named in the row, because the evaluator cannot load without the executor and D20 cannot build `bound` without the binder. The commit pin does not move.
