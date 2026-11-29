# Chunk F33: acceptance, `dm-ckd` built in the Studio flow (Studio repo)

Prototype. Synthetic data only. Not for clinical use. Needs: F32, C16 (DONE). Next: F35. Decision: ED-187 (working choice below).

## What this row proves
The Studio flow (workspace, composition model F17/F17a, publish bundle F27) rebuilds the CCIS-authored composed pathway `dm-ckd` from the same ten elements and two pathways, with the same bytes and checksums as the files CCIS wrote in phase C (rows C14, C15). A difference is a finding, not something to patch over.

## Fixture source (ED-187)
The CCIS files are not in this repo, and a test that skips without a checkout proves nothing in CI. So the build step copies, byte for byte, 14 files from a CCIS checkout into `test/fixtures/ecosystem/` and writes `MANIFEST.json` (name, SHA-256, CCIS commit):
- from `ccis/examples/ecosystem/`: the ten element files, `dm.pathway.json`, `ckd.pathway.json`, `dm-ckd.group.json`, `dm-ckd.pathway.json`;
- from `market-ecosystem/`: `index.json` (the entries of `dm-ckd.group` and `dm-ckd`).
Build step: clone CCIS `--depth 1` for this copy only (the protocol's one other repo); it is not a row on CCIS and adds no mirror row. If a file is missing or a name differs, STOP and say which.

## What to build (1 test, small fixtures, no module)
`test/acceptance-dm-ckd.test.js`, at most 8 cases, plain Node, no jsdom, nothing written to disk. It loads the fixtures into a workspace (`putArtefact`), builds a composition with the author text of C14 (read from CCIS `scripts/build-ecosystem-dm-ckd.js`, copied into constants in the test; wording unchanged), calls `composeAll`.
1. Fixtures match `MANIFEST.json` checksums (staleness guard).
2. `composeAll` is ok and ready: ten members, six required, no shared concept, no blocker, no note.
3. Group `bytes` equal `dm-ckd.group.json`.
4. Pathway `bytes` equal `dm-ckd.pathway.json` (sections `history, examination, assessment, diabetes, ckd`; two contexts; references group, dm, ckd).
5. The F27 publish bundle over the workspace plus the composed pair has index entries for `dm-ckd.group` and `dm-ckd` whose checksums equal those in the fixture `index.json`.
6. Pick order reversed gives equal bytes.
7. Removing `ckd.core` from the workspace gives a blocker (`missing-element`), pathway null.
8. Negative control: change one author text word, bytes differ from the fixture.

## Files to read (5 at most)
This tracker; `plan-chunks/01-core.md`; `test/composition-pathway.test.js` lines 1 to 40 (helpers to reuse); `src/composition.js` lines 82 to 110; `src/publish-bundle.js` exports (grep). CCIS: C14 script, text only.

## Files to change
New: the test, 14 fixture files, `MANIFEST.json`. Edit: `CHANGELOG.md`, tracker rows. No module, no page change, `index.html` unchanged, no dependency.

## Tests to run
New test, `composition-pathway`, `publish-bundle`, `source-sweep`, then `node --test` and `npm run build:check`. At most 3 breakage checks: change a fixture byte (case 1), change a text constant (case 3), drop an element from the workspace (case 7). Restore each.

## Size guard
One test about 120 lines, fixtures about 40 KB (check with `wc -c`; if over 80 KB, STOP and split). If bytes differ from CCIS, STOP: report the first differing member; do not alter the CCIS files or the Studio model here.

## Safety notes
Layout and references only; wording is demo text pending ED-2 review. No FHIR (ED-20). Fixtures say synthetic.

## Context impact
F35 (docs) cites this row as the proof that Studio and CCIS content agree.
