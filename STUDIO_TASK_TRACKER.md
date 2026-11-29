# Studio: Agent Protocol and Master Task Tracker (EMR + CCIS + Marketplace + Studio)

Repo: https://github.com/avi33tbtt/Vibe-Rounds---Clinical-Intelligence-Studio
Other repos this tracker drives: CCIS https://github.com/avi33tbtt/Vibe-Rounds---CCIS , EMR https://github.com/avi33tbtt/Vibe-Rounds---EMR-Enhancer-App , Marketplace https://github.com/avi33tbtt/Vibe-Rounds---Marketplace (created; only a LICENSE so far; Pages is still yours to enable in row C0). Later phases (J, K): CIP https://github.com/avi33tbtt/Vibe-Rounds-Contextual-Interaction-Platform (architecture scaffold, contracts and docs, no code yet) and PHR https://github.com/avi33tbtt/Vibe-Rounds---PHR (empty, LICENSE only).
Plan: `docs/ECOSYSTEM-PLAN.html`. Conventions: `plan-chunks/01-core.md`. Decisions: `DECISIONS.md`.
Prototype. Synthetic data only. Not for clinical use.

---

## PROTOCOL (instructions for Claude)

Trigger phrase: **"do next"**. Keep the session small: this protocol is written for a free-tier limit.

1. **Refresh first**: `git clone --depth 1` the Studio repo and the ONE other repo named in the next row's Repo column (CCIS, EMR, Marketplace, CIP or PHR; URLs are in the line above). If a clone fails, stop. Do not pick a task or write anything before both succeed.
2. **Read only these**: this file, `plan-chunks/01-core.md`, the chunk file of the row (if any), and from the target repo only its own conventions file (CCIS: `plan-chunks/01-core.md`; EMR: `emr-plan-chunks/01-core.md`; CIP: `docs/05-development-roadmap.md` and `contracts/README.md`; PHR: the conventions file row K3 writes). Do not read the other repo's tracker or `DECISIONS.md` unless the chunk names a range. For source files over 5 KB use `grep -n` and `sed -n` on the ranges the chunk names.
3. **Pick the next row**: the first row in table order with status `TODO` or `IN PROGRESS` whose **Needs** are all `DONE`. ONE row per "do next".
4. **Locks and owner rows**: phases B to H are `LOCKED` until you say **"start phase B"** (and so on). Never start a `LOCKED` row. Rows marked **(YOU)** are yours: Claude never marks them `DONE`; you say "done <id>".
5. **Chunk file first**: a docs-only row is done inline. Any other row without a chunk file: the task is to write `plan-chunks/chunk-<id>-<slug>.md` (docs only, under 5 KB: what to build, files to read with line ranges, files to change, tests, size guard, safety notes, context impact) from the row, the plan page, `DECISIONS.md` and what earlier rows learned. Then stop and ask you to approve it. The next "do next" builds it. Never edit a chunk file after its row has started: add a new row instead.
6. **Size check**: if the row cannot finish within its size guard or the target repo's budget rule, STOP, say which part to split off, add it as a new row (`B7a`). Do not half-build. Do not implement later rows.
7. **The target repo's conventions win**: its `01-core.md`, migration, route and test rules (EMR: next free migration number, permission matrix and audit tests, no DELETE or TRUNCATE grants, targeted tests; CCIS: pure modules, canonical JSON, CHANGELOG amendments with your approval, at most 3 `DECISIONS.md` rows). This file only decides which row runs and how the result is delivered. If the plan is ambiguous, take the most reasonable option, add at most 3 rows to `DECISIONS.md` (prefix `ED-`) and say so in the summary.
8. **Verify lightly**: run only the new or edited test files plus the safety files the target repo names. EMR needs PostgreSQL (`TEST_DATABASE_URL`, a scratch database). CCIS needs Node 22 or newer. At most 3 deliberate-breakage checks (undo a fix, see the new test fail, restore). If tests could not run, write that in the notes. Never claim a pass that was not seen.
9. **Deliver as one zip** named `eco-<id>-<date>.zip` (for example `eco-B1-2026-11-28.zip`). Top-level folders are `repo-studio/`, `repo-ccis/`, `repo-emr/`, `repo-marketplace/`, `repo-cip/`, `repo-phr/`; inside each, the repo-relative paths of new or changed files only. Always include `repo-studio/STUDIO_TASK_TRACKER.md` updated (status `DONE`, date, files, ONE line of notes, 200 characters max) and `repo-studio/DECISIONS.md` if changed. List the zip (`unzip -l`) and present it. Summary: 2 to 4 sentences: what was built, what needs your attention, the next row, and one line: "Extract each folder at its repo root, commit, push."
10. **Mirror rule**: when a row changes CCIS or EMR, also add ONE `DONE` row to that repo's own tracker: ID `ECO-<id>`, plan file `(Studio tracker)`, one-line task and notes. That keeps its tracker truthful. Never edit existing chunk files in any repo. CIP and PHR have no tracker yet: add one line under `Unreleased` in their `CHANGELOG.md` instead (K3 creates the PHR one).
11. **One change in flight per repo**: commit and push a zip before starting another row on the same repo. The CCIS and EMR chats may keep running their own rows between ecosystem rows; pull first.
12. **Never mark `DONE`** unless implemented and verified. **Never invent clinical content**: all clinical wording is synthetic demo content until a named clinician owner reviews it (ED-2).
13. **Free-tier budget**: read at most 5 files per task besides this tracker; a chunk file stays under 5 KB; a row creates at most 3 new modules, or 1 module plus 1 test plus small assets; a test file has at most 8 cases; no row adds more than one dependency, and a new dependency needs your OK first. Completed rows move to `docs/TRACKER-ARCHIVE.md` when this file passes 40 KB: do not read the archive.
14. **Integration rule (ED-20)**: the four apps exchange data natively and directly: the CCIS context envelope (EMR to CCIS), the run record (CCIS to EMR) and checksummed CCIS artefacts (Studio, Marketplace, EMR, CCIS). Never design or build a row in phases A to G that needs FHIR: no Questionnaire, Bundle or other FHIR resource as an internal format, a package format or the Studio file format. FHIR is an external export only and is built last, in phase H, which stays `LOCKED` until you say "start phase H". If a row seems to need FHIR, stop and ask.

Other commands: `status` (summary only), `redo <id>`, `skip <id>`, `split <id>`, `start phase <X>`, `done <id>`.

If a chat ends midway, nothing is `DONE` until verified: open a new chat, attach this file and say "do next".

---

## STATUS LEGEND
`TODO` | `IN PROGRESS` | `DONE` | `BLOCKED` | `SKIPPED` | `SPLIT` | `LOCKED`

## BUILD ORDER (critical path)

`A` decide and define -> `B` CCIS contract (standard 0.2.0) -> `C` content and Marketplace -> then `D` EMR, `E` CCIS analytics and `F` Studio can run in any order -> `G` integration and hardening; `H` external FHIR export comes last and is not needed for 0.1.0. After `G1`, three later phases may run in any order and none is needed for 0.1.0: `I` external terminology maps (SNOMED CT, LOINC) on top of the local codes, `J` the Contextual Interaction Platform (CIP), `K` the patient health record (PHR). Phase A row `A10` (terminology design) comes before `B1`.
Why this order: the Studio, the EMR import and the analytics all depend on the contract. Do not scaffold the Studio before B is DONE: it would hard-code a contract that changes.
Known gaps this plan closes: two meanings of "pathway", two element models, no concept key on EMR observations, hard-coded condition contexts (`context-map.js`), no element-group or rule-pack artefact in CCIS, and executor operators `first last min max coalesce` missing (CCIS finding F-9).

## DECISIONS NEEDED (row A1 writes these into `DECISIONS.md`)

| ID | Decision | Recommendation | Blocks |
|----|----------|----------------|--------|
| ED-1 | What "trajectory" means: design time (pathway) vs use time (what accumulates for a patient across pathways) | Yes: pathway is designed, trajectory is keyed by concept | A2, A5, D14 to D16 |
| ED-2 | Clinician owner for DM and CKD content, analytics parameters and any clinical rule | Name one; until then everything is demo and thresholds stay disabled | C7 to C14, E5 to E11, F12, D23 |
| ED-3 | Marketplace host, repo name, who can merge | GitHub repo plus Pages; you merge. Repo: https://github.com/avi33tbtt/Vibe-Rounds---Marketplace | C0 to C3 |
| ED-4 | Studio stack | Static, serverless, same as CCIS (hashed script, strict CSP) | F1 to F3 |
| ED-5 | Source of truth for pathways | Published CCIS artefacts; the EMR materialises sets and pathway versions from them | A5, D4 to D8 |
| ED-6 | Rule scope in version 1 | Data-quality rules only; clinical prompts wait for ED-2 | A6, B10 to B14, D19 to D23, F12 |
| ED-7 | Terminology | Local vocabulary only, as decided on 2026-11-25; binding slot kept | A3d, C4 |
| ED-8 | Name "CCIS" and product names | Decide before any public release | G9 |
| ED-9 | Concept keys | Implemented as terminology bindings in a `local` code system, not a new artefact type | A3d, B1, C4 |
| ED-10 | Where first content is authored | In the CCIS repo under `ccis/examples/ecosystem/` with the SDK and `market-build`, then synced to the Marketplace; the Studio takes over later | C4 to C16 |
| ED-11 | How apps share code | Copy with a pinned commit and a staleness test (as the EMR does for `contracts/`), no submodules | D1, D2, F2 |
| ED-12 | Concept ownership | Each concept has exactly one owner element; any other element that uses it references the owner, and a second owner is refused at publish | A3d, B2a, B15, D5, F11a |
| ED-20 | How do the apps exchange data? "EMR and CCIS talk with FHIR" must not mean FHIR-based exchange. | ANSWERED 2026-11-27 (your instruction): native and direct inside the ecosystem (envelope, run record, CCIS artefacts). FHIR only as an external export, built late (phase H). | H0 to H6, G1, G3 |
| ED-21 | The EMR already has FHIR inbound paths (R6e Questionnaire import, R6f Bundle import, `sdc.js`) and CCIS has LOCKED FHIR Mode rows (6.1 to 6.4). Keep them? | OPEN: keep them as they are, as optional external-edge tools. No ecosystem row depends on them and nothing new is built on them. Decide in H0. | H0 |
| ED-22 | How do local codes grow into SNOMED CT, LOINC and other terminologies later? | ANSWERED 2026-11-27 (your instruction): local keys are the identity and never change; external codes arrive later as separate `terminology-map` artefacts; local-only stays valid. Systems and licences are chosen in I0. | A10, B1, B1b, C4, I0 to I9, H3 |
| ED-23 | What is CIP's role and place in the ecosystem? | OPEN: the collection layer (asks, collects, hands over as proposals); the EMR decides what enters the record; native contracts only (ED-20). Fifth app. | J0 to J7, K7 |
| ED-24 | What is the PHR: who uses it, where the data lives, who holds consent? | OPEN: a patient-owned app on the same elements, pathways and concept keys; shares with a clinic only through CIP and EMR review; patient entries are never verified. | K0 to K9 |

---

## PHASE A: Decide and define (Studio repo, docs only)

Rows A0 to A10 are DONE (2026-11-27 and 2026-11-28) and moved to `docs/TRACKER-ARCHIVE.md`. Do not read the archive.

## PHASE B: The contract (CCIS repo, standard 0.2.0)

Phase B unlocked 2026-11-27. Rows B0, B1, B1a to B1f, B2, B2a, B2c, B3, B3a, B4, B5, B6, B6a, B7, B8, B8a, B9, B10, B11, B12, B12a, B12b, B13, B13a, B13b, B13c, B13p, B14, B14a, B15, B15a, B15b, B16, B16a, B17, B18, B18a, B19, B20 and B21 are DONE and moved to `docs/TRACKER-ARCHIVE.md` (do not read it); they count as DONE for every Needs column.

| ID | Repo | Needs | Task | Status | Date | Size | Notes |
|----|------|-------|------|--------|------|------|-------|
| B9a | CCIS | B9 | Optional: operators `first last` once a series input exists (several observations per input). Unlock only if you say so. | LOCKED | | split when reached | Split from B9: single-valued inputs (CCIS D-048). |
| B9b | CCIS | B9 | Optional: let a rule read a `quantity` record (bind a readable number with its unit) so `is-present` is true for it. Unlock only if you say so. Chunk file first. | LOCKED | | split when reached | Gap found in B18a (ED-59). |
| B14b | CCIS | B14a | Decide and build how a `stale` rule reads `asOf` (time since the last record): reserved input or other route; touches rule-pack schema, validator layers and `ccis-rules.js`. Unlock only if you say so. Chunk file first. | LOCKED | | split when reached | Gap found in B14a: `asOf` is not an input. |
| B19a | CCIS | B19 | Optional: warning CCIS-V5-054 when an artefact declaring standard 0.1.x uses 0.2.0-only members (`entryForm`, `contexts`, field `concept` or `ownedBy`, types `element-group` and `rule-pack`); rule catalogue tests change. Unlock only if you say so. | LOCKED | | 1 module edit, 1 test | Split from B19 (ED-60). |

## PHASE C: Content and Marketplace

Phase C unlocked 2026-11-28. Rows C0, C1, C2, C3, C4, C5, C6, C7, C8, C9, C11, C12, C13, C14, C15, C16 are DONE and moved to `docs/TRACKER-ARCHIVE.md` (do not read it); they count as DONE for every Needs column. C10 and C15a stay `LOCKED` (optional).

| ID | Repo | Needs | Task | Status | Date | Size | Notes |
|----|------|-------|------|--------|------|------|-------|
| C10 | CCIS | C7 | Optional content: `dm.foot`, `dm.dka`. Unlock only if you say so. | LOCKED | | 2 JSON, 1 test | |
| C15a | CCIS | C15 | Optional: make the `terminology-package` type publishable (type list in `ccis-market.js`, exempt value-set `members` from screen rule L-002, CHANGELOG amendment with your approval), then add the package to the ecosystem market. Unlock only if you say so. Chunk file first. | LOCKED | | split when reached | Found in C15 probe: M-004 then M-002 (ED-73). |

## PHASE D: EMR Enhancer

Phase D unlocked 2026-11-28 ("start phase D"). D23 stays `LOCKED` (needs ED-6 and ED-2). Rows D1 to D22, D24 and D25 are DONE and moved to `docs/TRACKER-ARCHIVE.md` (do not read it); they count as DONE for every Needs column.

Migrations use the next free number. Every new route updates the permission matrix and audit tests. Every new table gets the DELETE-forbid trigger and only the grants `emr_app` needs.

| ID | Repo | Needs | Task | Status | Date | Size | Notes |
|----|------|-------|------|--------|------|------|-------|
| D23 | EMR | D22 | Local enabling of rule parameters by a clinician, recorded. Unlock only if ED-6 allows clinical prompts and ED-2 names an owner. | LOCKED | | 1 migration, 1 routes file, tests | |

## PHASE E: CCIS analytics by pathway

Phase E unlocked 2026-11-29 ("start phase E"). E11 stays `LOCKED` (optional). Rows E1 to E10, E12 (E12a, E12b, E12c, E12c1, E12c2) and E13 are DONE and moved to `docs/TRACKER-ARCHIVE.md` (do not read it); they count as DONE for every Needs column. Rows are CCIS rows: their Needs are in the table; each adds a mirror row `ECO-<id>` to the CCIS tracker.

| ID | Repo | Needs | Task | Status | Date | Size | Notes |
|----|------|-------|------|--------|------|------|-------|
| E11 | CCIS | B9, B9a, E6 | Optional: generic trend-direction analytics for one repeating numeric concept (latest against previous, no threshold). Unlock only if you say so. | LOCKED | | 1 JSON, fixtures, 1 test | |
| E14 | CCIS | E12, D17, E5a | Acceptance: an EMR-exported DM+CKD envelope fixture with hand-calculated results through `npm run accept`. Chunk file: `plan-chunks/chunk-E14-ccis-acceptance-dm-ckd-envelope.md`. | DONE | 2026-11-29 | 1 script edit, 2 fixtures, 1 test | 8-case test pass; 3 breakage checks seen; 44 related tests pass. Envelope hand-written, not a real EMR export (ED-150); G1 and G3 compare. |
| E15 | CCIS | E14 | Docs: LIMITATIONS updates and README ecosystem section. | DONE | 2026-11-29 | docs | New `docs/LIMITATIONS-ECOSYSTEM.md`: the 0.1.0 file is frozen and approved, so it is not edited. Phase E is complete except optional E11. |

## PHASE F: Clinical Intelligence Studio (this repo)

Phase F unlocked 2026-11-29 ("start phase F"). F34 stays `LOCKED` (optional). F1 is first; F3 needs your OK for the `esbuild` pin and F32 for `puppeteer-core`. ED-4 (static, serverless, hashed script, strict CSP) is taken as accepted.

Screens follow the CCIS pattern: pure model, then view (jsdom test, not wired), then wiring. Nothing is stored in the browser; work is saved and loaded as one file.

| ID | Repo | Needs | Task | Status | Date | Size | Notes |
|----|------|-------|------|--------|------|------|-------|
| F1 | Studio | B21, ED-4 | Scaffold: `package.json`, CI, README with banners, conventions copied from CCIS (check its `package.json` for the test runner). Chunk file: `plan-chunks/chunk-F1-studio-scaffold.md`. | DONE | 2026-11-29 | 6 small files, 1 test | 8-case test pass; 3 breakage checks seen. Test runner `node --test`; CI has no `npm ci` until F3 adds a lockfile. |
| F2 | Studio | F1 | `scripts/vendor-ccis.js` pins CCIS into `vendor/ccis/` by commit (CCIS has no tag; row text said v0.2.0); staleness test. Chunk file: `plan-chunks/chunk-F2-vendor-ccis.md`. | DONE | 2026-11-29 | 1 script, 1 test, 35 vendored files | 8-case test pass (1 skipped without CCIS_CHECKOUT); 3 breakage checks seen. Pinned by commit 97a98951, CCIS version 0.1.0, no tag; 35 files; ED-151. |
| F3 | Studio | F2 | Pure SHA-256, esbuild pipeline to one hashed inline script, strict CSP shell page with banners, `--check`. One pinned dependency (esbuild), your OK first. Chunk file: `plan-chunks/chunk-F3-build-pipeline.md`. | DONE | 2026-11-29 | 2 modules, 1 script, 1 test, template, css | 8-case test pass; 3 breakage checks seen; 23 tests pass in all. esbuild 0.28.2 (your OK). index.html ~1.5 MB (ED-152). You run npm ci. |
| F4 | Studio | F3 | Workspace model: in-memory set of artefacts; save and load as one JSON file; no storage. Chunk file: `plan-chunks/chunk-F4-workspace-model.md`. | DONE | 2026-11-29 | 1 module, 1 test | 8-case test pass; 3 breakage checks seen; 31 tests pass in all. File format studio-workspace/1 (ED-153); only drafts replaceable. Not wired: index.html unchanged. |
| F5 | Studio | F4 | Catalogue model: load a market folder through the CCIS loader, list artefacts by type and version. Chunk file: `plan-chunks/chunk-F5-catalogue-model.md`. | DONE | 2026-11-29 | 1 module, 1 test, 1 vendored file | 8-case test pass; 3 breakage checks seen; 39 tests pass in all. Re-vendored at the same pin (36 files, ED-154). Not wired: index.html unchanged. |
| F6 | Studio | F5 | Catalogue view and file input; jsdom test, not wired. | DONE | 2026-11-29 | 1 module, 1 test, 1 vendored file | 8-case test pass; 3 breakage checks seen; 47 tests pass in all. jsdom 31.0.1 (your OK); 37 vendored files, same pin. Not wired: index.html unchanged. |
| F7 | Studio | F6 | Wire the catalogue; rebuild the page. | DONE | 2026-11-29 | small edits, 1 test | 8-case test pass; 3 breakage checks seen; 56 tests pass in all (1 skipped). index.html 1.57 MB. Latest catalogue kept in memory (`currentCatalogue`) for F8. |
| F8 | Studio | F7 | Element editor model: form state to SDK `element()` and back; test. | DONE | 2026-11-29 | 1 module (138 lines), 1 test | 8-case test pass; 3 breakage checks seen. Standard 0.1.0 not 0.2.0 (ED-156). Not wired: index.html unchanged. Extract eco-F7 zip first. |
| F9 | Studio | F8 | Element editor view; jsdom test, not wired. | DONE | 2026-11-29 | 1 module (133 lines), 1 test | 8-case test pass; 3 breakage checks seen; 71 tests pass in all (1 skipped). Not wired: index.html unchanged. F10 adds CSS for details and textarea. |
| F10 | Studio | F9 | Wire the element editor; rebuild. | DONE | 2026-11-29 | 1 module (28 lines), entry 89 lines, 1 test | 8-case test pass; 3 breakage checks seen; 79 tests pass in all (1 skipped). index.html 1.61 MB. Memory only; workspace file buttons are F10a. |
| F10a | Studio | F10 | Workspace file buttons: Save workspace (real Blob download of the F4 file) and Open workspace (file input); jsdom test; rebuild. Chunk file: `plan-chunks/chunk-F10a-workspace-file-buttons.md`. | DONE | 2026-11-29 | 1 module (17 lines), entry 118 lines, 1 test | 8-case test pass; 3 breakage checks seen; 87 tests pass (1 skipped). Blob download in real Chrome is F32. Edited wire-catalogue case 1 (input count now scoped to #catalogue). |
| F11 | Studio | F10, C4 | Concept picker from the `local` bindings (model and view together); jsdom test. Chunk file: `plan-chunks/chunk-F11-concept-picker.md`. | DONE | 2026-11-29 | 1 module (84 lines), 1 test | 8-case test pass; 3 breakage checks seen; 95 tests pass (1 skipped). Package from its own file (ED-158). Not wired: F11b. index.html unchanged. |
| F11b | Studio | F11 | Wire the concept picker into the element editor (package file input, one picker per field); rebuild. Chunk file: `plan-chunks/chunk-F11b-wire-concept-picker.md`. | DONE | 2026-11-29 | 1 module (40 lines), entry 122 lines, 1 test | 8-case test pass; 3 breakage checks seen; 103 tests pass (1 skipped). index.html 1.72 MB. Two older tests scoped to their own controls (wire-editor 5, workspace-file 1). |
| F11a | Studio | F11, B2a | Concept ownership report: per concept its owner element and users; duplicate owners and the same concept under different keys flagged; creating an element warns before a second owner is made; jsdom test. Chunk file: `plan-chunks/chunk-F11a-concept-ownership-report.md`. | DONE | 2026-11-29 | 1 module (79 lines), 1 test | 8-case test pass; 3 breakage checks seen (one needed a stronger case); 111 tests pass (1 skipped). Not wired: F13. index.html unchanged. ED-160. |
| F12 | Studio | F10 | Validate panel model: eight layers, compile, checksum; diagnostics by rule id. Chunk file: `plan-chunks/chunk-F12-validate-panel-model.md`. | DONE | 2026-11-29 | 1 module (66 lines), 1 test | 8-case test pass; 3 breakage checks seen (case 4 strengthened); 119 tests pass (1 skipped). Unresolved owner is skipped by CCIS, not failed (ED-161). Not wired: F13. |
| F13 | Studio | F12 | Validate panel view; jsdom test, not wired. Split from the original F13 (view, wiring, ownership report, rebuild), which was over the size guard. Chunk file: `plan-chunks/chunk-F13-validate-panel-view.md`. | DONE | 2026-11-29 | 1 module (56 lines), 1 test | 8-case test pass; 3 breakage checks seen (case 3 strengthened); 127 tests pass (1 skipped). Not wired: F13a. index.html unchanged. |
| F13a | Studio | F13, F11a | Wire the validate panel: Check button after Build, `known` from catalogue and workspace elements (`elementsFrom`), the F11a ownership report and second-owner warnings, CSS if needed; rebuild. Chunk file: `plan-chunks/chunk-F13a-wire-validate-panel.md`. | DONE | 2026-11-29 | 1 module (49 lines), studio-app.js +9 lines, 1 test | 8-case test pass; 3 breakage checks seen (case 4 strengthened); 135 tests pass (1 skipped). index.html 1.73 MB. wire-editor case 5 scoped to the form's own details. Concept package not in check. |
| F14 | Studio | F13a | Pathway composer model: pick elements, build the pathway through the SDK, open a draft and write it back. Contexts split to F14a, section editing to F14b. Chunk file: `plan-chunks/chunk-F14-pathway-composer-model.md`. | DONE | 2026-11-29 | 1 module (117 lines), 1 test | 8-case test pass; 3 breakage checks seen; 143 tests pass (1 skipped). Sections split to F14b (first draft was 167 lines, over the 160 guard). Range is a bare version, stage is `report` (ED-162, ED-163). Not wired. |
| F14a | Studio | F14 | Pathway contexts in the composer model: set contexts (known context tags, label, elements), agreement report and additive proposals, build them through the SDK; test. Chunk file: `plan-chunks/chunk-F14a-pathway-contexts.md`. | DONE | 2026-11-29 | 1 module (78 lines), form edit 7 lines, 1 test | 8-case test pass; 3 breakage checks seen; 152 tests pass (1 skipped); build:check ok. Label defaults to tag text, proposals additive (ED-164). Not wired: F15. |
| F14b | Studio | F14 | Section editing in the composer model: add, rename, remove (items move, none lost), move sections and items, add a known section item (`SECTION_NAMES`); test. Chunk file: `plan-chunks/chunk-F14b-pathway-sections.md`. | DONE | 2026-11-29 | 1 module (62 lines), form edit 3 lines, 1 test | 8-case test pass; 3 breakage checks seen; 160 tests pass (1 skipped); build:check ok. Empty sections dropped at build (ED-165). Not wired: F15. |
| F15 | Studio | F15a, F15b, F15c | Pathway composer view, in three parts (the whole view was over the size guard, about 250 lines). | SPLIT | 2026-11-29 | | Split into F15a, F15b, F15c. All three DONE 2026-11-29. |
| F15a | Studio | F14a, F14b | Composer view, basics: texts, exclusions, picked elements, add and remove, errors, read-only state; jsdom test, not wired. Chunk file: `plan-chunks/chunk-F15a-pathway-view-basics.md`. | DONE | 2026-11-29 | 1 module (86 lines), 1 test | 8-case test pass; 3 breakage checks seen; 168 tests pass (1 skipped); build:check ok. Add select takes `available` from F16. Not wired: index.html unchanged. |
| F15b | Studio | F15a | Composer view, sections: sections and items, rename, move, add section item, remove; jsdom test, not wired. Chunk file: `plan-chunks/chunk-F15b-pathway-view-sections.md`. | DONE | 2026-11-29 | 1 module (101 lines), 1 test | 8-case test pass; 3 breakage checks seen; 176 tests pass (1 skipped); build:check ok. Chunk file was missing from the repo; added in this zip. Not wired: F16. |
| F15c | Studio | F15b | Composer view, contexts: contexts, element membership, agreement report, Propose button; jsdom test, not wired. Chunk file: `plan-chunks/chunk-F15c-pathway-view-contexts.md`. | DONE | 2026-11-29 | 1 module (107 lines), 1 test | 8-case test pass; 3 breakage checks seen; 184 tests pass (1 skipped); build:check ok. F16 passes `report` (contextReport rows). Not wired: index.html unchanged. |
| F16 | Studio | F16a, F16b, F16c | Wire the composer, in three parts (it was over the size guard). | SPLIT | 2026-11-29 | | Split into F16a, F16b, F16c. All three DONE 2026-11-29. |
| F16a | Studio | F15c | Pathway edit state: view events to the F14 model functions (redraw flag), latest element per id, available list, open a pathway from the catalogue; pure test. Chunk file: `plan-chunks/chunk-F16a-pathway-state.md`. | DONE | 2026-11-29 | 1 module (72 lines), 1 test | 8-case test pass; 3 breakage checks seen; 192 tests pass (1 skipped); build:check ok. Highest version wins (ED-166). Not on the page: index.html unchanged. |
| F16b | Studio | F16a | Composer mount: the three views, New, Open from the catalogue, Build, Check, Save to workspace; jsdom test, not on the page. Chunk file: `plan-chunks/chunk-F16b-composer-mount.md`. | DONE | 2026-11-29 | 1 module (95 lines), 1 test | 8-case test pass; 3 breakage checks seen; 216 tests pass (1 skipped); build:check ok. Found already in the repo, verified here. Not on the page until F16c. |
| F16c | Studio | F16b | Put the composer on the page (template section, `studio-app.js` edit); rebuild; built-page test. Chunk file: `plan-chunks/chunk-F16c-composer-on-page.md`. | DONE | 2026-11-29 | small edits, 1 test | 8-case test pass (wire-composer); index.html up to date. Found already in the repo, verified here; breakage checks run on F16b only. |
| F17 | Studio | F16c, B8, B8a | Composition model: conflict report, owner choice per shared concept, composed element group through `ccis-compose.js`. The composed pathway is split to F17a. Chunk file: `plan-chunks/chunk-F17-composition-model.md`. | DONE | 2026-11-29 | 1 module (85 lines), 1 test | 8-case test pass; 3 breakage checks seen (CCIS picks the highest version itself, so check 2 drops newer elements); 215 tests pass (1 skipped). Not wired. Unchosen second owner blocks, not ready:false. |
| F17a | Studio | F17 | Composed pathway in the composition model: stages, scope, intended use and exclusions from the author, `composePathway`, result with the group; test. Chunk file: `plan-chunks/chunk-F17a-composed-pathway.md`. | DONE | 2026-11-29 | 1 module edit (113 lines), 1 test | 8-case test pass; 3 breakage checks seen; 224 tests pass (1 skipped); build:check ok. Pathway only from a ready group (ED-167). Not wired: F18. |
| F18 | Studio | F18a, F18b | Composition view, in two parts (inputs; owner choices and results). Split because one view was over the size guard. | SPLIT | 2026-11-29 | | Split into F18a, F18b. Both DONE 2026-11-29. |
| F18a | Studio | F17a | Composition view, inputs: texts, exclusions, picked pathways, add and remove; jsdom test, not wired. Chunk file: `plan-chunks/chunk-F18a-composition-view-inputs.md`. | DONE | 2026-11-29 | 1 module (59 lines), 1 test | 8-case test pass; 3 breakage checks seen; 232 tests pass (1 skipped); build:check ok. Not wired: F19. index.html unchanged. |
| F18b | Studio | F18a | Composition view, choices and results: owner choice per shared concept, group and pathway results, blockers, revisions, notes; jsdom test, not wired. Chunk file: `plan-chunks/chunk-F18b-composition-view-results.md`. | DONE | 2026-11-29 | 1 module (72 lines), 1 test | 8-case test pass; 3 breakage checks seen; 240 tests pass (1 skipped); build:check ok. Not wired: F19. index.html unchanged. |
| F18c | Studio | F18b | Composition results view: keep the owner choice and Clear choice visible for a concept whose choice made the group ok (today the rows come from `sharedConcepts` and the select is gone). Chunk file: `plan-chunks/chunk-F18c-keep-clear-choice.md`. | DONE | 2026-11-29 | 1 module edit (77 lines), 2 test cases | Cases 9, 10 added (10 in file); 2 breakage checks seen; 250 tests pass (1 skipped); build:check ok. Not wired: F19b. index.html unchanged. |
| F19 | Studio | F19a, F19b | Wire composition, in two parts (mount; on the page). Split because the mount is a new module plus the page edit. | SPLIT | 2026-11-29 | | Split into F19a, F19b. Both DONE 2026-11-29. |
| F19a | Studio | F18b, F17a | Composition mount: inputs and results views joined to the F17 model; New, Compose, Save to workspace; jsdom test, not on the page. Chunk file: `plan-chunks/chunk-F19a-composition-mount.md`. | DONE | 2026-11-29 | 1 module (74 lines), 1 test | 8-case test pass; 3 breakage checks seen (cases 5, 7 strengthened); 248 tests pass (1 skipped). Not wired: F19b. Gap: F18b hides Clear choice once a choice makes the group ok (F18c). |
| F19b | Studio | F19a | Put the composition on the page (template section, `studio-app.js` edit); rebuild; built-page test. Chunk file: `plan-chunks/chunk-F19b-composition-on-page.md`. | DONE | 2026-11-29 | small edits (app 151 lines), 1 test | 8-case test pass; 3 breakage checks seen; 258 tests pass (1 skipped); build:check ok. index.html 1.81 MB. Save hoisted to one `saveToWorkspace`. No older test needed changes. |
| F20 | Studio | F16c, E1 | Analytics attach model: static compatibility of a chosen analytics package with the pathway; required or optional. Chunk file: `plan-chunks/chunk-F20-analytics-attach-model.md`. | DONE | 2026-11-29 | 1 module (58 lines), form edit 7 lines, 1 test | 8-case test pass; 3 breakage checks seen; 265 tests pass (1 skipped); build:check ok. index.html rebuilt, 1.81 MB (ED-168). Not wired: F21, F22. |
| F21 | Studio | F20 | Analytics attach view; jsdom test, not wired. Chunk file: `plan-chunks/chunk-F21-analytics-attach-view.md`. | DONE | 2026-11-29 | 1 module (100 lines), 1 test | 8-case test pass; 3 breakage checks seen; 273 tests pass (1 skipped); build:check ok. Not wired: F22. index.html unchanged. F22 adds CSS and passes `available`, `report`. |
| F22 | Studio | F21 | Wire analytics attach; rebuild. Chunk file: `plan-chunks/chunk-F22-wire-analytics-attach.md`. | DONE | 2026-11-29 | 1 module (31 lines), composer 108 lines, state 78 lines, 1 test | 8-case test pass; 3 breakage checks seen (case 2 strengthened); 281 tests pass (1 skipped); build:check ok. index.html 1.86 MB. Runtime ceilings are ours (ED-169). Report after Build only. |
| F23 | Studio | F16c, B17, ED-6 | Rule pack form model, basics: pack text, scope, inputs, parameters (declared, disabled); rules and tests copied through. Split from the original F23 (over the size guard). Chunk file: `plan-chunks/chunk-F23-rule-form-basics.md`. | DONE | 2026-11-29 | 1 module (151 lines), 1 test | 8-case test pass; 3 breakage checks seen; 289 tests pass (1 skipped); build:check ok. validatePanel accepts packs. R-007 added (ED-170). Not wired: F24. |
| F23a | Studio | F23 | Rule form model, rules: add, edit and remove `missing` and `conflicting` rules over declared inputs with fixed expressions and a message template; test. Chunk file first. Chunk file: `plan-chunks/chunk-F23a-rule-form-rules.md`. | DONE | 2026-11-29 | 1 module (89 lines), rule-form.js 157 lines, 1 test | 8-case test pass; 3 breakage checks seen; 297 tests pass (1 skipped); build:check ok. Rename guards added to F23 edits (ED-171). Not wired: F24. |
| F23b | Studio | F23a | Rule form model, synthetic tests: id, rule, fixture name, expectation, enabled parameters (test only); test. Chunk file first. Chunk file: `plan-chunks/chunk-F23b-rule-form-tests.md`. | DONE | 2026-11-29 | 1 module (70 lines), 1 test | 8-case test pass; 3 breakage checks seen; 305 tests pass (1 skipped); build:check ok. Coverage report only (ED-172). Fixture list still missing: F25. Not wired: F24. |
| F23c | Studio | F23b, B14b | Optional: `stale` and `interval-documentation` rules. Unlock only if you say so; `stale` needs B14b (`asOf` is not a rule input). Chunk file first. | LOCKED | | split when reached | Split from F23. |
| F24 | Studio | F24a, F24b, F24c | Rule builder view, in three parts (the whole view was over the size guard). | SPLIT | 2026-11-29 | | Split into F24a, F24b, F24c. |
| F24a | Studio | F23b | Rule builder view, basics: texts, scope, inputs, parameters (declared only), errors, read-only state; jsdom test, not wired. Chunk file: `plan-chunks/chunk-F24a-rule-view-basics.md`. | DONE | 2026-11-29 | 1 module (110 lines), 1 test | 8-case test pass; 3 breakage checks seen; 313 tests pass (1 skipped); build:check ok. Edits by index (ED-173). Not wired: F26. index.html unchanged. |
| F24b | Studio | F24a | Rule builder view, rules: add `missing` and `conflicting` rules over declared inputs, id, severity, message, remove; jsdom test, not wired. Chunk file: `plan-chunks/chunk-F24b-rule-view-rules.md`. | DONE | 2026-11-30 | 1 module (105 lines), 1 test | 8-case test pass; 3 breakage checks seen; 321 tests pass (1 skipped); build:check ok. Add rule takes first inputs (ED-174). Not wired: F26. |
| F24c | Studio | F24b | Rule builder view, tests: tests per rule, fixture name, expected result, test-only parameter enables, coverage report; jsdom test, not wired. Chunk file: `plan-chunks/chunk-F24c-rule-view-tests.md`. | DONE | 2026-11-30 | 1 module (108 lines), 1 test | 8-case test pass; 3 breakage checks seen; 329 tests pass (1 skipped); build:check ok. Coverage passed in, not computed (ED-175). Not wired: F26. |
| F25 | Studio | F25a, F25b | Rule tester: run the rule on a synthetic sample context, show the trace and the prompts, in two parts (model, view). Split because model plus view was over the size guard. | SPLIT | 2026-11-30 | | Split into F25a, F25b. |
| F25a | Studio | F24c, B14 | Rule tester model: pack from the form, bind a sample context, evaluate with all parameters disabled, trace rows (fired, did-not-fire, not-evaluated) and prompts; test. Chunk file: `plan-chunks/chunk-F25a-rule-tester-model.md`. | DONE | 2026-11-30 | 1 module (36 lines), 1 test | 8-case test pass; 3 breakage checks seen (parameter check not testable: rules read none); 337 tests pass (1 skipped); build:check ok. ED-176. Not wired: F26. |
| F25b | Studio | F25a | Rule tester view: sample-context file input, as-of text, Run button, trace rows and prompts drawn with textContent only; jsdom test, not wired. Chunk file: `plan-chunks/chunk-F25b-rule-tester-view.md`. | DONE | 2026-11-30 | 1 module (76 lines), 1 test | 8-case test pass; 3 breakage checks seen; 345 tests pass (1 skipped); build:check ok. ED-177. Not wired: F26. index.html unchanged. |
| F26 | Studio | F26a, F26b, F26c | Wire the rule builder and tester, in three parts (it was over the size guard). | SPLIT | 2026-11-30 | | Split into F26a, F26b, F26c. |
| F26a | Studio | F25b | Rule edit state: view events to the rule form model (redraw flag, `where` for errors), latest pathway per id, open a rule pack from the catalogue; pure test. Chunk file: `plan-chunks/chunk-F26a-rule-state.md`. | DONE | 2026-11-30 | 1 module (65 lines), 1 test | 8-case test pass; 3 breakage checks seen; 353 tests pass (1 skipped); build:check ok. ED-178. Not wired: F26b, F26c. index.html unchanged. |
| F26b | Studio | F26a | Rule builder mount: the four views over the state, New, Open from the catalogue, Build, Check, Save to workspace; jsdom test, not on the page. Chunk file: `plan-chunks/chunk-F26b-rule-builder-mount.md`. | DONE | 2026-11-30 | 1 module (102 lines), 1 test | 8-case test pass; 3 breakage checks seen (case 5 strengthened); 361 tests pass (1 skipped); build:check ok. Not on the page: F26c. index.html unchanged. |
| F26c | Studio | F26b | Put the rule builder on the page (template section, `studio-app.js` edit); rebuild; built-page test. Chunk file: `plan-chunks/chunk-F26c-rule-builder-on-page.md`. | DONE | 2026-11-30 | small edits (app 159 lines), 1 test | 8-case test pass; 3 breakage checks seen; 369 tests pass (1 skipped); build:check ok. index.html 1.95 MB. No older test needed changes. Market refuses markup in a pack name, so case 8 types it. F26 complete. |
| F27 | Studio | F13, F19b | Publish bundle model: artefacts, market index fragment and checksum manifest; no clock; pure. Chunk file: `plan-chunks/chunk-F27-publish-bundle-model.md`. | DONE | 2026-11-30 | 1 module (60 lines), 1 test | 8-case test pass; 3 breakage checks seen (case 1 strengthened); 377 tests pass (1 skipped); build:check ok. EMR package bundle is F27a (ED-179). Not on the page: F28, F29. |
| F27a | Studio | F27 | EMR package bundle `ccis-package-bundle/1` from the same artefacts (ED-80): reconcile with the Marketplace `docs/PUBLISHING.md` and the EMR reader; pure; test. Chunk file: `plan-chunks/chunk-F27a-emr-package-bundle.md`. | DONE | 2026-11-30 | 1 module (65 lines), 1 test | 8-case test pass; 3 breakage checks seen (case 1 strengthened); 385 tests pass (1 skipped); build:check ok. EMR needs pathway elements in the bundle (ED-181). Not on the page. |
| F28 | Studio | F27 | Publish view with a real Blob download; jsdom test. Chunk file: `plan-chunks/chunk-F28-publish-view.md`. | DONE | 2026-11-30 | 1 module (75 lines), 1 test | 8-case test pass; 3 breakage checks seen; 393 tests pass (1 skipped); build:check ok. Download names use the whole path, `/` as `__` (ED-183). Not wired: F29. index.html unchanged. |
| F29 | Studio | F29a, F29b, F29c | Wire publish, document the pull request step, rebuild, in three parts (the page entry is at 159 of 160 lines, so a refactor comes first). | SPLIT | 2026-11-30 | | Split into F29a, F29b, F29c. All three DONE 2026-11-30. |
| F29a | Studio | F28, F27a | Publish mount: Build publish bundle over the shared workspace and catalogue, package file, view inside; jsdom test, not on the page. Chunk file: `plan-chunks/chunk-F29a-publish-mount.md`. | DONE | 2026-11-30 | 1 module (31 lines), 1 test | 8-case test pass; 3 breakage checks seen; 401 tests pass (1 skipped); build:check ok. All workspace artefacts, snapshot at click (ED-184). Not on the page: F29c. index.html unchanged. |
| F29b | Studio | F29a | Move the page mounts (composer, composition, rules, shared save) from `studio-app.js` into `src/page-mounts.js` so the entry has room; no behaviour change; rebuild; older wire tests unchanged. Chunk file: `plan-chunks/chunk-F29b-page-mounts.md`. | DONE | 2026-11-30 | 1 module (25 lines), entry 159 to 133 lines, 1 test | 7-case test pass; 3 breakage checks seen (rules refill needed case 5b); 408 tests pass (1 skipped); build:check ok. No older test changed. index.html rebuilt, 1.95 MB. F29c adds publish. |
| F29c | Studio | F29b | Put publish on the page (template section, one mount call); `docs/PUBLISH-TO-MARKETPLACE.md` (place the downloaded files in a folder, then the pull request); rebuild; built-page test. Chunk file: `plan-chunks/chunk-F29c-publish-on-page.md`. | DONE | 2026-11-30 | small edits (page-mounts 26 lines), 1 doc (28 lines), 1 test | 8-case test pass; 3 breakage checks seen; 416 tests pass (1 skipped); build:check ok. index.html 1.97 MB. Artefact ids hold no `__`, so the rename is safe. No older test changed. Marketplace PUBLISHING.md still stale (G5). |
| F30 | Studio | F30a, F30b | Hostile-string sweep over every model-fed view, in two parts (a source guard and coverage audit; the missing dynamic cases). | SPLIT | 2026-11-30 | | Split into F30a, F30b. |
| F30a | Studio | F29c | Source sweep: no unsafe sink, no network or storage, `createElement` only in the download link, `makeDom` in every view; hostile-test coverage audit with an `UNCOVERED` list. Chunk file: `plan-chunks/chunk-F30a-source-sweep.md`. | DONE | 2026-11-30 | 1 test (75 lines) | 7-case test pass; 3 breakage checks seen; 441 of 444 pass (2 real-Chrome download cases fail in this sandbox, F32 is yours). build:check ok. Test was already in the repo; verified here. |
| F30b | Studio | F30a | Hostile cases for each module the F30a audit leaves in `UNCOVERED`; empty the list. Chunk file: `plan-chunks/chunk-F30b-field-concepts-hostile.md`. | DONE | 2026-11-30 | 1 test (about 85 lines), 1 small test edit | 7-case test pass; 3 breakage checks seen; 431 tests pass (1 skipped); build:check ok. UNCOVERED now empty. A hostile package is refused by CCIS checks. |
| F31 | Studio | F30b | Hostile-string sweep over the file-fed views (catalogue, workspace load). Chunk file: `plan-chunks/chunk-F31-file-fed-hostile.md`. | DONE | 2026-11-30 | 1 test (about 145 lines) | 7-case test pass; 3 breakage checks (first was too weak, redone); 438 tests pass (1 skipped); build:check ok. No unsafe path found; markup cannot enter a market by publish. |
| F32 | Studio | F31 | One real-Chrome smoke test. Adds `puppeteer-core`, pinned as in CCIS; your OK first. Chunk file: `plan-chunks/chunk-F32-real-chrome-smoke.md`. | DONE | 2026-11-30 | 1 test (about 175 lines), 1 dependency | Test written; run in real Chrome by you (your "done F32"); skips without Chrome, fails in CI without it. Scaffold case 3 edited. ED-186. |
| F33 | Studio | F33a, F33b, F33c | Acceptance: build `dm-ckd` in the Studio flow (jsdom) and compare bytes and checksums with the CCIS-authored content from phase C. Chunk file: `plan-chunks/chunk-F33-acceptance-dm-ckd.md`. | SPLIT | 2026-11-30 | | Probe found three byte differences from the CCIS files (ED-188). Split into F33a, F33b, F33c. Chunk file stays as written; F33c builds it. |
| F33a | Studio | F32 | Composition author stages: the composed pathway takes `stages` from a chosen source pathway (explicit choice, none by default) instead of the placeholder; model, test. Chunk file: `plan-chunks/chunk-F33a-composition-stages.md`. | DONE | 2026-11-30 | 1 module edit (123 lines), 1 test | 8-case test pass; 3 breakage checks seen; 449 of 452 pass (2 real-Chrome download cases fail in sandbox, F32 is yours; 1 skipped). build:check ok. index.html rebuilt, 1.97 MB. ED-189. No view control yet. |
| F33b | Studio | F33a | Optional analytics on the composed pathway (`extraAnalytics`, e.g. the paired renal-glycaemic package) in the composition model; test. Chunk file first. | TODO | | 1 module edit, 1 test | Found in F33 probe (ED-188). ED-167 said this waits for F20 (DONE). |
| F33c | Studio | F33b | Acceptance: build `dm-ckd` in the Studio flow and compare bytes and checksums with the CCIS files (the F33 chunk file). Needs your answer on the standard version (ED-188). | TODO | | 1 test, 14 fixture files | Chunk file: `plan-chunks/chunk-F33-acceptance-dm-ckd.md` (written, approved by your "do next"). |
| F34 | Studio | F26 | Optional: AI-assisted drafting through the CCIS draft gate. Needs CCIS 4.3b rows DONE. Unlock only if you say so. | LOCKED | | split when reached | |
| F35 | Studio | F33c | `docs/LIMITATIONS.md` (sourced lines) and README for 0.1.0. | TODO | | docs | |
| F36 | Studio (YOU) | F35 | Run the full `npm test`, then `git tag v0.1.0` and push. | TODO | | none | |

## PHASE G: Integration and hardening

| ID | Repo | Needs | Task | Status | Date | Size | Notes |
|----|------|-------|------|--------|------|------|-------|
| G1 | Studio | F36, D24, E15 | `docs/E2E-RUNBOOK.md`: Studio bundle, Marketplace, EMR import, apply, envelope, CCIS run, run record back into the EMR. Native path only; no FHIR anywhere in it (ED-20). | LOCKED | | docs | |
| G2 | Studio | G1 | Script that runs a Studio bundle through the CCIS command line with no EMR; checked against expected outputs. | LOCKED | | 1 script, 1 test | |
| G3 | EMR | G1 | Script and test for the EMR half: import a Studio bundle from file, export an envelope, import a CCIS run record. Test that no FHIR resource is read or written on this path (ED-20). | LOCKED | | 1 script, 1 test | |
| G4 | CCIS | G1 | Unlock CCIS 6.2 (signing) for Marketplace artefacts; its own chunk file first. | LOCKED | | per CCIS split | |
| G5 | Studio | G4 | Governance: `CONTRIBUTING.md` with the independence rule (an author is never the reviewer) and a release checklist; mirror in the Marketplace repo. | LOCKED | | docs | |
| G6 | Studio | G1 | Security review checklist for Marketplace content: text injection in displayed fields, checksum and pin checks, replay of old versions. Review is yours. | LOCKED | | docs | |
| G7 | EMR | D25 | Unlock R7c, R7d, R8a to R8d in the EMR tracker with the import and rule paths added to each. | LOCKED | | per EMR rows | |
| G8 | Studio (YOU) | G6 | Clinician review of all demo content; name the clinical owner (ED-2); decide whether clinical prompts may start (ED-6). | LOCKED | | none | |
| G9 | Studio | G8, ED-8 | Release coordination: version table, tags in every repo built (EMR, CCIS, Studio, Marketplace; CIP and PHR when phases J and K ran), CHANGELOG entries, final name decision. | LOCKED | | docs | |

## PHASE H: External FHIR export (LATE, optional for 0.1.0)

FHIR is only the outward format for people and systems outside the ecosystem (ED-20). Export direction only: nothing here changes how the EMR, CCIS, Studio and Marketplace talk to each other, and internal rows stay the system of record. Starts only when you say "start phase H". Already built in the EMR: pure exporters R6a to R6d (Observation, Condition, AllergyIntolerance, MedicationRequest) and the offline conformance pack R6g-1; none has a route yet.

| ID | Repo | Needs | Task | Status | Date | Size | Notes |
|----|------|-------|------|--------|------|------|-------|
| H0 | Studio (YOU) | G3 | Say "start phase H". Decide who the external consumer is and which resources are wanted, and answer ED-21 (keep or retire the FHIR inbound paths). | LOCKED | | none | |
| H1 | Studio | H0 | `docs/FHIR-EXPORT-BOUNDARY.md`: what leaves (native rows through R6a to R6d), export only, how a concept key becomes an external code at export time through the binding slot (a `local` code is never a Coding, as the EMR already rules), what is never exported, loss report, no clinical claim. | LOCKED | | docs | |
| H2 | EMR | H1 | Export routes over the existing exporters: one case or patient to a FHIR Bundle; new permission, audit on every export, matrix and audit tests; reads only. Chunk file first; split if over the guard. | LOCKED | | 1 routes file, permissions, tests | |
| H3 | EMR | H2, I4 | Concept mapping at export: use the verified `terminology-map` content imported in phase I (I4), only for systems you licensed in I0; otherwise codes stay text. Nothing invented. Skip if phase I is not built. | LOCKED | | 1 module edit, 1 test | |
| H4 | EMR (YOU) | H2 | Run the public HL7 validator on the fixtures and one real H2 export (EMR row R6g-2 covers the fixtures; do not duplicate it). Say "done H4" with the result. | LOCKED | | none | |
| H5 | CCIS | H0 | Optional: external export of CCIS results (run record or analytics output). Resource choice is open. CCIS rows 6.1 to 6.4 (FHIR Mode) stay in the CCIS tracker. Unlock only if you say so. | LOCKED | | per CCIS split | |
| H6 | Studio | H4 | Docs: external export step in `docs/E2E-RUNBOOK.md`; `docs/LIMITATIONS.md` lines (not clinically validated, export only, text codes unless H3). | LOCKED | | docs | |

## PHASE I: External terminology maps (LATE, optional for 0.1.0)

Local concept keys stay the identity inside the ecosystem (ED-9, ED-22). SNOMED CT, LOINC or any other system is added later as a separate, versioned `terminology-map` artefact (concept key to external code, status, reviewer, licence note). No element, observation or pathway is rewritten, and local-only always stays valid. Codes are copied from an official release file you supply, never typed from memory. Starts only when you say "start phase I". Native artefacts only (ED-20).

| ID | Repo | Needs | Task | Status | Date | Size | Notes |
|----|------|-------|------|--------|------|------|-------|
| I0 | Studio (YOU) | G1, A10 | Say "start phase I". Choose the systems (SNOMED CT, LOINC, others), edition, licence or affiliate status and who holds it, and which concepts go first. This reopens ED-7 for those systems only. | LOCKED | | none | |
| I1 | CCIS | I0, B21 | `terminology-map` artefact schema: local concept key, external system id, version, code, display, mapping status, reviewer, licence note. Additive, so 0.2.0 artefacts still validate. Chunk file first. | LOCKED | | 1 schema, 1 test | |
| I2 | CCIS | I1 | Validator rules: concept key exists in the `local` package, system listed and version pinned, one active map per concept and system, no change to a local key; test. | LOCKED | | 1 module edit, 1 test | |
| I3 | CCIS | I2 | Release-file check: read a code list you supply (for example a SNOMED CT subset or the LOINC table), confirm each map code and display against it. No network, nothing redistributed; test with a tiny synthetic stand-in. | LOCKED | | 1 script, 1 test | |
| I4 | EMR | I2, D3 | Import maps (append-only, migration, matrix tests); the element bindings list gains the external code beside `local`; observations stay keyed by concept; an unmapped concept stays valid. Chunk file first. | LOCKED | | 1 migration, 1 routes file, tests | |
| I5 | Studio | I2, F11a | Map editor, model and view together: pick a concept, choose a code from the imported release file, set status; jsdom test, not wired. | LOCKED | | 1 module, 1 test | |
| I6 | Studio | I5 | Wire the map editor; rebuild. | LOCKED | | small edits, 1 test | |
| I7 | Marketplace | I2, C2 | CI accepts `terminology-map` artefacts and refuses any file that redistributes licensed code lists. | LOCKED | | 1 script edit, 1 test | |
| I8 | Studio (YOU) | I6, I7 | Licence check and terminologist review of every map. Say "done I8". | LOCKED | | none | |
| I9 | Studio | I8 | Docs: README and `docs/LIMITATIONS.md` lines (local codes by default, maps optional, not clinically verified, licence terms). | LOCKED | | docs | |

## PHASE J: Contextual Interaction Platform, CIP (LATE, optional for 0.1.0)

Repo: https://github.com/avi33tbtt/Vibe-Rounds-Contextual-Interaction-Platform . Scaffold only: README, `docs/00` to `06`, `contracts/` (collection specification, task, response envelope), a synthetic hypertension example, `src/` and `tests/` are placeholders. CIP asks for and collects information (patient forms, AI agents, messaging) and hands it over as proposals. The EMR decides what enters the record. Starts only when you say "start phase J".

| ID | Repo | Needs | Task | Status | Date | Size | Notes |
|----|------|-------|------|--------|------|------|-------|
| J0 | Studio (YOU) | G1 | Say "start phase J". Confirm CIP's role and its place as the fifth app; answer ED-23. | LOCKED | | none | |
| J1 | Studio | J0 | `docs/CIP-INTEGRATION.md`: what CIP reads (published pathway and element artefacts, by concept key, checksummed), what it returns (response envelope as a proposed observation with provenance, never a direct write), how a CIP collection specification relates to an element (wording is CIP's, meaning is the element's), how CIP's ADR-0001 ("the EMR owns definitions") fits ED-5, native path only (ED-20), no silent promotion. Read CIP `docs/03-integration-contracts.md`, `contracts/` and the ADR by line range. | LOCKED | | docs | |
| J2 | CIP | J1, B21 | Pin CCIS contract copies into `contracts/` with a commit pin and staleness test (ED-11); add concept key to the response envelope schema. Chunk file first. | LOCKED | | files, 1 schema edit, 1 test | |
| J3 | CIP | J2 | Pure pathway-requirement reader: pathway package and elements to a requirement list by concept key; missing or stale check against an envelope fixture; test. | LOCKED | | 1 module, 1 test | |
| J4 | CIP | J3 | Collection specification generator: element to question item (type, unit, options from the local value set); patient wording is a separate reviewed field; synthetic only; test. | LOCKED | | 1 module, 1 test | |
| J5 | EMR | J4, D8 | Review queue for proposals from CIP: append-only staging, accept or reject through the existing review rules, provenance kept, audit, matrix tests. Chunk file first; split if over the guard. | LOCKED | | 1 migration, 1 routes file, tests | |
| J6 | CIP | J4, J5 | Vertical slice from the CIP README with a mock EMR: requirement, task, form, response, proposal, acknowledgement; synthetic data; test. | LOCKED | | 1 module, 1 test | |
| J7 | Studio | J6 | Docs: CIP section in `docs/E2E-RUNBOOK.md` and `docs/LIMITATIONS.md` line; CIP `CHANGELOG.md` line. | LOCKED | | docs | |

## PHASE K: Patient health record, PHR (LATE, optional for 0.1.0)

Repo: https://github.com/avi33tbtt/Vibe-Rounds---PHR (empty, LICENSE only). Works on the same elements, pathways and concept keys, and helps patients see and record their own information. Shares with a clinic only through CIP and EMR review. Starts only when you say "start phase K".

| ID | Repo | Needs | Task | Status | Date | Size | Notes |
|----|------|-------|------|--------|------|------|-------|
| K0 | Studio (YOU) | J1 | Say "start phase K". Answer ED-24: who the patients are, languages, where the data lives, who holds consent, relation to the EMR. | LOCKED | | none | |
| K1 | Studio | K0 | `docs/PHR-DESIGN.md`: which elements a patient may see or enter, patient wording and plain-language help kept apart from clinician labels, trajectory by concept key from the patient's own data (ED-1), sharing through CIP, consent and revocation, privacy, what the PHR never does (diagnose, advise, change a clinician's pathway), patient entries are `patient-reported` and never verified. | LOCKED | | docs | |
| K2 | CCIS | K1, B21 | Optional patient-facing facets on element and pathway (audience, patient label, plain-language help, patient may enter). Additive; unlock only if K1 shows it is needed. Chunk file first. | LOCKED | | 1 schema edit, 1 test | |
| K3 | PHR | K1 | Scaffold: README with banners, conventions file, `CHANGELOG.md`, `.gitattributes`, CI, vendored CCIS pin with staleness test (ED-11). Synthetic data only. Chunk file first. | LOCKED | | small files, 1 test | |
| K4 | PHR | K3 | Pure patient record model: values by concept key, epistemic states, missing never zero; save and load as one file, no browser storage; test. | LOCKED | | 1 module, 1 test | |
| K5 | PHR | K4, K2 | Patient pathway view: published pathway to a patient form model; jsdom test, not wired. | LOCKED | | 1 module, 1 test | |
| K6 | PHR | K5 | Wire the form; trajectory view by concept key; hostile-string test; rebuild. | LOCKED | | small edits, 1 test | |
| K7 | PHR | K6, J5 | Share with a clinic: build a CIP response envelope from entered values with a consent record; the EMR review queue (J5) receives it. | LOCKED | | 1 module, 1 test | |
| K8 | Studio (YOU) | K7 | Privacy, security and clinician review of PHR content, wording and consent text. Say "done K8". | LOCKED | | none | |
| K9 | Studio | K8 | Docs: `docs/LIMITATIONS.md` and release table entries for CIP and PHR. | LOCKED | | docs | |

---

## ITEMS ONLY YOU CAN DO

- **A0:** upload the tracker, conventions file and plan page.
- **A1a:** answer ED-1 to ED-12. ED-2 (clinician owner) and ED-3 (Marketplace host) matter most.
- **B0 and B21:** tag and test CCIS yourself (the full suite is too long for a free session).
- **C0:** the Marketplace repo exists (https://github.com/avi33tbtt/Vibe-Rounds---Marketplace); confirm it is public, enable Pages, say "done C0".
- **H0, H4 and ED-21 (late):** FHIR export is yours to start. Answer ED-21, run the public validator, and decide whether any licensed terminology is wanted (reopens ED-7).
- **I0, I8 (late):** choose terminology systems, hold the licence, review the maps.
- **J0, K0, K8 (late):** confirm CIP's role, define the PHR (users, data custody, consent), review PHR privacy and wording.
- **Dependencies:** approve `esbuild` (F3) and `puppeteer-core` (F32) pins; run `npm ci` after pulling.
- **Before any real use:** clinician review, privacy and security review, licence checks (including any SNOMED CT or LOINC use), EMR go-live gate (R8e). Nothing here is cleared for clinical use.

## OPEN QUESTIONS
See `DECISIONS.md` (ED rows) and `docs/ECOSYSTEM-PLAN.html`.
