# Chunk D12a: pure composed-form model (two or more pathways, shared fields once)

Prototype. Synthetic data only. Not for clinical use. EMR repo. Needs: D10, D11 (DONE). Next: D12 (read route), D13 (page). Rules: standing rules 5, 6, 9, 14; EMR `01-core.md`.

## Why D12 is split (rule 6)
D12 as written ("a read route ... using the vendored compose module") is two things: the merge logic and the route. Probe found two blockers for using the compose module as is:
- `vendor/ccis/ccis-compose*.js` are ES modules (`import`/`export`); the EMR server is CommonJS and nothing outside `test/vendor-ccis.test.js` loads them. A route would need dynamic `import()` of vendored files.
- `conflictReport` and `composePathway` work on CCIS artefacts (element documents, pathway manifests, author text such as `scope`). The EMR stores set definitions and pathway versions (`entry_form`, `contexts`), not those artefacts. `composePathway` makes a NEW pathway artefact; a case only needs a composed VIEW.
So D12a is the pure view merge over what the EMR stores. D12 then adds the route.

## What to build
New CommonJS, dual-use `composed-form.js` (like `pathway-form.js`, about 90 lines; STOP and split if over 120). One export `composeForm({ pathways, sets })`:
- `pathways`: array, in the order the pins were applied, of `{ slug, version, entryForm, contexts }`. `sets`: slug to `{ title, fields }` (fields may carry `concept`, a local key, as D5 stores it).
- Run `PathwayForm.buildForm` per pathway (reuse, do not copy). Sections merge by `id` (first label wins; a different label for one id is note `section-label`), items appended in order.
- An element item is placed once per set slug (first placement wins). A field whose `concept` is already placed by another set is NOT drawn again: it is listed under `shared` as `{ concept, owner: {set, field}, users: [{set, field}] }`, owner = first placement (ED-12: one owner per concept; the stored owner check already refused second owners at import). Fields with no concept are never merged (no match by label).
- Result `{ sections, contexts, shared, unplaced, notes, problems }`. Contexts union by id, elements deduplicated, first-seen order. `problems` keep the D10 codes only (never package text). `notes` carry codes and ids only.
- Pure: no DOM, database, clock, random or network; inputs not mutated. Never an ES import; no vendored file is loaded.

## Files to read
`pathway-form.js` (whole, 63 lines); `package-pathway.js` lines 1 to 40 (concept map shape); `test/pathway-form.test.js` lines 1 to 25 (fixture style).

## Files to change
New: `composed-form.js`, `test/composed-form.test.js`. Edit: none. Mirror row `ECO-D12a` in `EMR_TASK_TRACKER.md`. Serving it to the page is D13.

## Tests (at most 8, `node --test`)
1. Two pathways, shared section id: one merged section, items in order.
2. Shared concept: drawn once at the owner, the user field listed under `shared`.
3. Same label, no concept: both kept (no label matching).
4. Same set in both pathways: placed once.
5. Section label conflict: first label wins, note `section-label`.
6. Contexts union and dedupe.
7. Hostile strings pass through as plain strings; problems are codes only.
8. Inputs not mutated; same input gives deep-equal output; one pathway gives the same sections as `buildForm`.
At most 3 breakage checks (match by label, drop the owner check, mutate an input).

## Size guard
1 module, 1 test, no other edit. Over 120 lines: split section merge from concept merge.

## Safety notes
Layout only; no value, number or clinical text is made. Shared fields are shown once but each set keeps its own stored value (B0 section 5): D13 must still write to the owner set. Demo content (ED-2).

## Context impact
D12 (route) needs D12a. D13 needs D12 and D11. D14 to D16 are unchanged.
