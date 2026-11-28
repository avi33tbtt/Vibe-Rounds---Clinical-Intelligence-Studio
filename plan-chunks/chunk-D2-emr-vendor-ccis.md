# Chunk D2: vendor the CCIS validator, canonical JSON, SHA-256 and compose modules into the EMR

Prototype. Synthetic data only. Not for clinical use. Repo: EMR (https://github.com/avi33tbtt/Vibe-Rounds---EMR-Enhancer-App). Needs: D1 (DONE). Next: D3 (migration: `concept_key`). Decision: ED-77 (new, working choice below). ED-11 applies (copy, pinned commit, staleness test, no submodules).

## Probe result (run before writing this chunk, real files)
CCIS commit `ccf64202be8bd4c345b8069471b0bc5ff98828bc` (the D1 pin). The import closure of `ccis-compose.js`, `ccis-compose-group.js`, `ccis-compose-pathway.js` and `ccis-sha256.js` is 22 files, 1.22 MB, of which 1.06 MB is the generated `ccis/validators/ccis-validators.js` (compiled schemas). The only external import in the closure is `node:crypto` (in `ccis-compile.js`). The CCIS files are ES modules; the EMR is CommonJS. Probe: copied unchanged into a folder with a `package.json` of `{"type":"module"}`, they load from a CommonJS file with `await import()`; `canonicalize` returns `{ ok, text }`; `checksumOf` equals the `ccis-sha256.js` `createHash` result; `LAYER_NAMES` has 8 entries. The EMR has no `.gitattributes` (line-ending changes would break the hashes), runs Node 22 in Docker and CI (`engines` says >=20; CCIS needs >=22). `Dockerfile` does `COPY . .`, so `vendor/` ships.

## What to build
1. Byte copies of the 22 files into `vendor/ccis/`, same relative paths (root files at `vendor/ccis/`, the bundle at `vendor/ccis/ccis/validators/`): `ccis-compile`, `ccis-compose`, `ccis-compose-group`, `ccis-compose-pathway`, `ccis-concept-owners`, `ccis-sha256`, `ccis-validator`, and the 14 `ccis-validator-*.js` files the validator imports, plus the bundle. Never edit a copy.
2. New (EMR-owned, not copies): `vendor/ccis/package.json` = `{"type":"module"}`; `vendor/ccis/SOURCE.json` (same shape as `contracts/SOURCE.json`: source, commit, standard, SHA-256 per file; use the D1 commit so contracts and code match); `vendor/ccis/README.md` (what, why, how to update, "always `await import()` from CommonJS, never `require`"); `.gitattributes` with `vendor/ccis/** -text` and `contracts/** -text`.
ED-77 (working choice): copy the ES modules unchanged and load them by dynamic `import()`, instead of rewriting them to CommonJS (a rewrite would break the byte-for-byte staleness test). `ccis-rules`, `ccis-exec` and `ccis-bind` are not vendored here; D20 adds them in its own row. No wrapper module is added now; D5 will add the first loader.

## Files to read
`contracts/SOURCE.json` (shape); `test/contracts-pin.test.js` lines 1 to 30 (pattern); CCIS `ccis-compile.js` lines 200 to 222 (`canonicalize`, `checksumOf`). Do not read the bundle.

## Files to change
New: 22 copies, 3 EMR-owned files in `vendor/ccis/`, `.gitattributes`, `test/vendor-ccis.test.js`. Changed: `EMR_TASK_TRACKER.md` (mirror row `ECO-D2`). No migration, route, dependency or `package.json` edit. Matrix and audit tests do not apply.

## Tests (at most 8 cases, `test/vendor-ccis.test.js`, pure, no database)
1. Every file in `SOURCE.json` exists and its SHA-256 matches.
2. The files on disk (except the 3 EMR-owned ones) are exactly the files listed (22).
3. Every relative import in the vendored `.js` files resolves to a file inside `vendor/ccis/`; the only bare import is `node:crypto`.
4. All five entry modules load through `import()`.
5. `canonicalize` sorts keys; `checksumOf(text)` equals `sha256:` plus the `ccis-sha256.js` `createHash` result for the same text.
6. `canonicalize('{')` returns `ok: false`, not a throw.
7. `LAYER_NAMES` has 8 entries; `conflictReport`, `composeGroup`, `composePathway` are functions.
8. If `CCIS_DIR` is set: each copy equals its CCIS file byte for byte (skipped otherwise).
Also run `test/contracts-pin.test.js` and `test/envelope.test.js`. At most 3 breakage checks (change one byte in a copy, delete one vendored file, drop one entry from `SOURCE.json`). No PostgreSQL needed; say so in the notes.

## Size guard
22 byte copies, 3 small EMR-owned files, 1 test, 1 `.gitattributes`. STOP and split if the probe's load check fails with the real copies, or if the closure has grown past 22 files. If the EMR CI or Docker image refuses the 1.2 MB folder, stop and report; do not trim the bundle.

## Safety notes
Code only, no patient data, no network, no file access beyond its own imports. Nothing runs at EMR start-up yet: no route or page uses it until D5. Nothing is cleared for clinical use.

## Context impact
Reads about 4 KB; adds about 1.22 MB of copied code and about 4 KB of test and docs.
