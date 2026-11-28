# Chunk D1: refresh the EMR `contracts/` from CCIS 0.2.0

Prototype. Synthetic data only. Not for clinical use. Repo: EMR (https://github.com/avi33tbtt/Vibe-Rounds---EMR-Enhancer-App). Needs: B21 (DONE). Next: D2 (vendor the CCIS validator and compose modules). Decision: ED-76 (new, working choice below). ED-11 applies (copy with a pinned commit and a staleness test, no submodules).

## Probe result (run before writing this chunk, real files)
CCIS `ccis/schemas/` at commit `ccf64202be8bd4c345b8069471b0bc5ff98828bc` (2026-11-28) has 15 schema files. The EMR `contracts/` has 7. Against that commit: `context-envelope`, `run-record`, `run-result`, `validation-record` are byte-identical; `manifest`, `analytics`, `import-report` differ; `element`, `pathway`, `element-group`, `rule-pack` are missing. The `$ref` closure of those four adds `decision-node` (from pathway) and `terminology-binding` (from element); everything else points only at `manifest`. `ccis-runs.js` loads schemas by file name into Ajv2020 (`strict: false`); `envelope.test.js` and `envelope-versions.test.js` read `contracts/*.json` directly.

## What to build
1. Copy these CCIS schema files byte for byte into `contracts/`: new `element`, `pathway`, `element-group`, `rule-pack`, `decision-node`, `terminology-binding`; refreshed `manifest`, `analytics`, `import-report`. The other four stay as they are (identical). Never hand-edit a copy.
2. New `contracts/SOURCE.json`: `{ "source": "<CCIS URL>", "path": "ccis/schemas/", "commit": "<sha>", "standard": "0.2.0", "files": { "<name>": "<sha256 of the file bytes>" } }`, all 13 `.json` files in `contracts/` listed. Use the CCIS `v0.2.0` tag commit if that tag exists when you build (check `git ls-remote --tags`), otherwise the commit above; write the one used.
3. Edit `contracts/README.md`: replace the commit paragraph with the new pin, name the new files and who uses them (D2, D5, D8, D19), keep the "never hand-edit" line, point to `SOURCE.json`. Remove the R3i special case sentence (all files now share one commit).
ED-76 (working choice): `terminology-package` and `execution-manifest` are not copied. The package is not publishable yet (C15a is LOCKED) and the EMR does not read execution manifests. Add them in a new row if needed. A machine-readable `SOURCE.json` is added so the staleness test needs no README parsing.

## Files to read
`contracts/README.md` (whole, 1.7 KB); `test/envelope.test.js` lines 1 to 20 (pattern); `ccis-runs.js` lines 20 to 32 (schema loading). In CCIS: `ccis/schemas/manifest.schema.json` (diff against the old copy only, `diff` not a full read).

## Files to change
New: 6 schema copies, `contracts/SOURCE.json`, `test/contracts-pin.test.js`. Changed: 3 schema copies, `contracts/README.md`. Mirror row (rule 10): one `DONE` row `ECO-D1` in `EMR_TASK_TRACKER.md`. No migration, no route, no dependency. The permission matrix and audit tests do not apply (nothing served).

## Tests (at most 8 cases, `test/contracts-pin.test.js`, pure, no database)
1. Every file listed in `SOURCE.json` exists and its SHA-256 matches (catches a hand edit).
2. No `.json` file in `contracts/` is missing from `SOURCE.json`, and none listed is missing (13 files).
3. Every `$ref` to a `*.schema.json` resolves to a file in `contracts/`.
4. All 13 schemas load into one Ajv2020 (`strict: false`) and compile.
5. `manifest` accepts types `element-group` and `rule-pack`; `pathway` has `entryForm` and `contexts` properties; `element` field has a `concept` property (0.2.0 markers).
6. A tiny hand-built manifest header is accepted and one with an unknown type is refused (synthetic, no clinical text).
7. `SOURCE.json` has a 40-hex commit and `standard` `0.2.0`.
8. If `CCIS_DIR` is set: each copy equals `CCIS_DIR/ccis/schemas/<name>` byte for byte (skipped otherwise, like the Marketplace tests).
Also run: `test/envelope.test.js`, `test/envelope-versions.test.js`, `test/ccis-runs*.test.js` (name found by `ls`), and the safety test files `01-core.md` names. At most 3 breakage checks (change one byte in a copy, delete a `$ref` target, drop a file from `SOURCE.json`). No PostgreSQL is needed for these files; say so in the notes.

## Size guard
6 new copies, 3 refreshed copies, 1 JSON, 1 test, 1 doc edit. STOP and split if an existing envelope or run-record test fails after the refresh (the manifest type list may have grown): report which test and what changed, and add a row; do not edit those tests silently.

## Safety notes
Definitions only, no patient data. The refresh does not change what the EMR does at runtime; it changes the shapes it can check. Nothing is cleared for clinical use.

## Context impact
Reads about 6 KB; adds about 75 KB of copied schemas and about 3 KB of test and docs.
