# Chunk D5a: pathway proposal, concept map and owner blockers

Prototype. Synthetic data only. Not for clinical use. EMR repo. Needs: D5, D4 (DONE). Next: D6 (staging). Decisions: ED-83, ED-84 (new working choices below). Rules: ED-12, ED-17, Studio rules 5, 6, 9; `docs/PACKAGE-DESIGN.md` sections 2 to 4, 7 to 9.

## Probe result (real files)
- `package-import.js` (D5, 136 lines): `parsePackage` returns `{ ok, proposals, blockers, counts, bundleHash }`; set proposals are built in `elementProposal` (line 76); pathway artefacts are skipped today. The CCIS `entryForm` and `contexts` names elements by CCIS id and fields by CCIS `key`, but the EMR set uses slug and the field id (`x-emrFieldId` wins), so the layout must be translated.
- Real `dm.pathway.json` (CCIS ecosystem sample, one file read in D5): `manifest` (`id`, `name`, `version`, `references`), `scope`, `elements[{id, type, range}]` with a bare version, `stages`, `entryForm.sections[{id, label, items}]` (items `{kind:'element', element, fields?, rowGroups?, visibleByDefault?}` or `{kind:'section', section}`), `contexts[{id, label, elements}]`.
- `vendor/ccis/ccis-concept-owners.js` exports `conceptOwners(docs)`: per concept `owners`, `users`, `status` (`ok`, `second-owner`, `needs-owner`), highest version per element id. `ccis-validator-entryform.js` line 7: the five known section ids.
- D4 columns: `entry_form` is an object, `contexts` an array, source id, version, bare-hex checksum.

## What to build
1. New `package-pathway.js` (about 110 lines, pure, CommonJS): `pathwayProposals(verifiedPathways, setProposals)` and `conceptMap(elementDocs, setProposals)`.
2. Edit `package-import.js` (about 15 lines): `elementProposal` also records `fieldIds` (CCIS key to EMR field id); `parsePackage` passes verified `pathway` artefacts and element docs to the new module and adds `pathways`, `conceptMap` and `counts.pathways` to the result; its blockers join `blockers`.
3. Pathway proposal `{ key:'pathway:<slug>', kind:'pathway', draft:true, slug (id, dot to hyphen), title (manifest.name, at most 200), description (scope, at most 2000, plain), steps:[{ set: slug, source: {artefactId, version} }], entryForm, contexts, source:{artefactId, version, checksum bare hex}, blockers, ready }`.
   - ED-83: step order is the first appearance of each element in `entryForm`, once per element, at most 30. `entryForm` is rewritten with set slugs and EMR field ids (`element` to `set`, `fields` and `rowGroups` through `fieldIds`); `section` items are kept. Output holds booleans and text only.
   - Blockers: `range` not a bare exact version; element not in the bundle or not `ready` (`member-not-ready`); element in `elements` but not placed in `entryForm`; unknown section id; duplicate section id; context naming an element not in `elements`; field in `fields` or `rowGroups` not in its element; more than 30 elements; slug invalid; text not plain (title, scope, section and context labels, ids).
4. Concept map `[{ concept, owner:{set, field}|null, users:[{set, field}], status }]`, sorted by concept. ED-84: `second-owner` and `needs-owner` are blockers (code `concept-owner`, names concept and element ids only); type and unit agreement (ED-16) is left to the Marketplace CI.
5. An `element-group` artefact is verified but not read here.

## Files to read
`package-import.js` lines 76 to 100 and 118 to 136; `vendor/ccis/ccis-concept-owners.js` lines 32 to 50; `vendor/ccis/ccis-validator-entryform.js` lines 1 to 12; `test/package-import.test.js` lines 1 to 30 (fixtures).

## Files to change
New: `package-pathway.js`, `test/package-pathway.test.js`. Edit: `package-import.js`, `EMR_TASK_TRACKER.md` (mirror row `ECO-D5a`). No route, migration or page.

## Tests (at most 8 cases, no database)
1. Valid pathway: step order from `entryForm`, slugs and EMR field ids in the layout, contexts translated, bare-hex source.
2. A caret range, a missing element, a not-ready element: named blockers.
3. An element left out of `entryForm`, 31 elements: blockers.
4. Unknown and duplicate section id, a context naming an outside element, an unknown field: blockers.
5. Hostile text in title, scope and labels: blockers, never echoed.
6. Two elements that each own one concept: `concept-owner` blocker; a user with no owner: blocker.
7. Shared concept with one owner and one user: map entry with `status: ok` and EMR set and field ids.
8. Same input gives identical output; no number anywhere in `entryForm` or `contexts`.
At most 3 breakage checks (drop the order rule, drop the field translation, ignore `second-owner`). Run these plus `package-import.test.js`, `vendor-ccis.test.js`.

## Size guard
1 new module (STOP and split if over 150 lines), 1 small edit, 1 test. No new dependency.

## Safety notes
A pathway says what is recorded, never what to do. Nothing is guessed; blocked stays blocked. Demo content (ED-2). Context impact: reads about 9 KB, adds about 10 KB.
