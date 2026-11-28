# Chunk D19: pure rule pack import check (first third of tracker D19)

Prototype. Synthetic data only. Not for clinical use. Repo: EMR. Needs: D8, B14 (DONE). Next: D19a. Rules: ED-5, ED-6 (data-quality only), ED-11, ED-20, ED-104 (new, below), Studio rules 5, 6, 9, 14; EMR `01-core.md` (rules arrive disabled; no clinical content). Split (rule 6): D19 pure check, D19a staging, D19b pin, D19c vendor refresh.

## Probe result (real files)
- `docs/RULE-PACK-DESIGN.md` section 3 (shape), 7 (governance), 9 (author is never reviewer), 11 (EMR side). Section 11: import is a staged draft, pinned to a pathway version through review, append-only.
- EMR `contracts/rule-pack.schema.json` required members: `manifest class scope inputs parameters rules tests provenance sourceNote`; optional `governance`. Rules at most 20; inputs read by `concept`; parameters are declared, never valued (`enabledByDefault`, `suppliedBy`); scope lists pathway references.
- `vendor/ccis/` already has `ccis-validator.js` (`validateArtefact(input, options)`, layers 1 to 8 incl. the rule-pack layers) and `ccis-compile.js` (checksum). It does NOT have `ccis-rules.js` (the evaluator): that is D19c, needed by D20, not here.
- `package-import.js` (10.8 KB) is the pattern: bundle `ccis-package-bundle/1`, `load()` of the vendored ESM, blockers with path and code, no artefact text in messages, bare-hex checksums out. Read lines 25 to 50 and 99 to 147 only.

## What to build
New pure `rule-pack-import.js` (under 120 lines, no database, clock, network or random): `async parseRulePacks(bundle) -> { packs, blockers, counts, bundleHash }`. For each `rule-pack` artefact in a `ccis-package-bundle/1`:
1. Checksum matches (else blocker `checksum-mismatch`, pack not read).
2. The vendored `validateArtefact` verdict has no failed layer (else blocker `validator-<layer>`, codes and paths only).
3. ED-6: `class` must be `data-quality` (else `class-not-allowed`); every parameter `enabledByDefault: false` (else `parameter-enabled`); author differs from reviewer when a reviewer is named (`same-person`); message templates and source note are plain text (no `<`, `>`, control characters, URL schemes: reuse the `plain` idea from `package-import.js`, copy 3 lines, do not import private helpers) else `text-not-plain`.
4. Output per ready pack: `{ slug, title, class, scope: [pathway artefact ids], inputs: [{ id, concept }], parameters: [{ id, kind }], ruleCount, source: { artefactId, version, checksum (bare hex) }, blockers }` plus the pack body for later storage. Anything not a `rule-pack` in the bundle is ignored and counted. At most 20 packs and 1 MB.
ED-104 (working choice): a pack with any blocker is not stageable (all or nothing per pack); concept keys are NOT checked against the EMR here (the pin step D19b checks them against the pathway's concept map).

## Files to read
`package-import.js` lines 25 to 50 and 99 to 147; `vendor/ccis/ccis-validator.js` lines 570 to 660 (`validateArtefact`, options, result shape); `contracts/rule-pack.schema.json` top level and `$defs.text`; `docs/RULE-PACK-DESIGN.md` sections 3 and 7 (Studio repo).

## Files to change
New: `rule-pack-import.js`, `test/rule-pack-import.test.js`. Edit: `EMR_TASK_TRACKER.md` (mirror `ECO-D19`). No route, migration, page or dependency.

## Tests (at most 8, pure)
First build a hand-written synthetic pack and run the vendored validator on it: use it only once it passes all layers. Then: 1 valid pack gives a proposal with bare-hex source; 2 wrong checksum; 3 a validator failure (remove a required member); 4 class `clinical-prompt` refused; 5 an enabled parameter refused; 6 author equals reviewer refused; 7 hostile message text refused and not echoed; 8 non-rule-pack artefacts ignored and counted, more than 20 packs refused.
At most 3 breakage checks (drop the class check, drop the checksum check, echo text). Run: the new test, `package-import`, `rule-pack` related tests if any (grep `test/` for `rulepack`).

## Size guard
1 module, 1 test. STOP and split again if a valid fixture needs more than about 80 lines, or if `validateArtefact` cannot run on this Node without a new file or dependency.

## Safety notes
All wording is synthetic demo content (ED-2). The module never runs a rule and never reads a patient. Messages name paths and codes only. Nothing is stored here.

## Context impact
Reads about 12 KB; adds about 8 KB.
