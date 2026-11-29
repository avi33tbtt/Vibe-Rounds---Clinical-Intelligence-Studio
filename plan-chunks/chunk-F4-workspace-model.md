# Chunk F4: workspace model, in memory, saved and loaded as one file (Studio repo)

Prototype. Synthetic data only. Not for clinical use.

## Why this row exists
Every Studio screen (catalogue F5 to F7, editors F8 on, composer F14 on) works on one set of artefacts held in memory. Nothing is kept in the browser (ED-4, rule in `plan-chunks/01-core.md`), so the only way to keep work is one file the person saves and loads. F4 is that pure model. No view, no DOM, no disk: the later view reads a file as text and gives the text to the model, and gets text back for a Blob download.

## What to build (1 module, 1 test)
`src/workspace.js`, pure and synchronous, no clock, network, randomness or storage. It imports only from `vendor/ccis/` (`canonicalize`, `checksumOf`, `verifyChecksum`, `ARTEFACT_TYPES` from `ccis-sdk.js`).

- State is a frozen value; every function returns a new workspace (never mutates).
- Entry key is `<manifest.id>@<manifest.version>`. Each entry holds `{ artefact }` (the plain JSON artefact) and a derived `checksum` (`sha256:` of the canonical text, computed by the model, never typed in).
- `emptyWorkspace()`.
- `putArtefact(ws, artefact)`: accepts a plain object whose `manifest` has a string `id`, a semver `version` and a `type` in `ARTEFACT_TYPES`. Refuses (returns `{ ok: false, code, path }`, fixed sentence, never quotes the value) anything else, a value that does not canonicalise, and a replace of an entry whose `manifest.status` is not `draft` (published versions are immutable, rule 7: a change is a new version). Same key with a draft replaces it. The model does NOT validate against the CCIS layers; that is F12.
- `removeArtefact(ws, key)`, `getArtefact(ws, key)`, `listArtefacts(ws)` (sorted by id, then version by semver order using the vendored `compareSemver`; each row: key, id, version, type, status, checksum).
- `saveWorkspace(ws)`: returns text: canonical JSON of `{ format: 'studio-workspace/1', banner: 'Prototype. Synthetic data only. Not for clinical use.', artefacts: [{ key, checksum, artefact }] }` sorted by key. Deterministic: the same workspace always gives the same bytes.
- `loadWorkspace(text)`: parses (size limit 5 MB, refuses a duplicate JSON key or a `__proto__` key through `canonicalize`), checks `format`, recomputes every checksum and refuses the whole file if one differs or a key does not match its manifest (all or nothing). Returns `{ ok: true, workspace }` or `{ ok: false, code, path }`. Never executes or follows anything in the file (rule 9).
- Refusal list `WORKSPACE_REFUSALS` (code and fixed sentence), like `SDK_REFUSALS`: W-001 not a workspace file, W-002 too large, W-003 unknown format, W-004 checksum mismatch, W-005 artefact member wrong, W-006 published version cannot be replaced, W-007 duplicate key.
- No FHIR resource anywhere (ED-20). The file format is the Studio's own, not an artefact type.

## Files to read (5 at most)
This tracker; `plan-chunks/01-core.md`; `vendor/ccis/ccis-compile.js` lines 22 and 203 to 236 (done while writing this chunk); `vendor/ccis/ccis-sdk.js` lines 134 to 160; one CCIS element example from `vendor/` is NOT needed: tests build artefacts inline with the vendored SDK.

## Files to change
New: `src/workspace.js`, `test/workspace.test.js`. Edit: CHANGELOG, tracker row. At most 1 `DECISIONS.md` row (ED-: file format name and entry rules). No build change: nothing imports the module until F7, so `index.html` stays as is.

## Tests (at most 8 cases)
Empty workspace saves and loads; put, list (order) and get; refuses a bad manifest, a bad type and a value that cannot canonicalise, each with its code and no quoted value; a draft is replaced, a non-draft is refused (W-006); save is deterministic and load of save gives the same workspace (round trip, checksums equal `checksumOf` of the canonical text); load refuses a changed byte in an artefact (W-004), a wrong format, a duplicate key and a 5 MB+ input; hostile strings (`<script>`, `__proto__`, very long text) survive save and load as plain data and are never interpreted; the source has no clock, network, randomness or storage API.

## Tests to run
The new test and `node --test`. At most 3 breakage checks: skip the checksum check on load; allow replacing a non-draft; make save order depend on insertion order. Each must fail, then restore.

## Size guard
1 module, 1 test. If the module passes about 200 lines, STOP and split `loadWorkspace` into F4a.

## Safety notes
Synthetic data only; the module stores nothing and reads no file. Text in a loaded file is untrusted data (rule 9); display escaping is the later view's job (F30, F31 test it).

## Context impact
F5 (catalogue) puts loaded market artefacts into a workspace with `putArtefact`; F8 and F14 edit through it; F27 builds the publish bundle from `listArtefacts`.
