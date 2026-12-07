# Baseline audit (PLAN task T0.1)

Date: 2026-12-07. Method: fresh `git clone --depth 1` of all four repos, Node v22.23.5, `npm ci` where a lockfile exists, then each repo's own test runner. Prototype. Synthetic data only. Not for clinical use.

## 1. Clone and versions

| Repo | Branch | HEAD | Files |
|------|--------|------|-------|
| Studio | main | 8aa2d56 (2026-12-06) | 515 |
| CCIS | main | ccd34f0 (2026-12-07) | 916 |
| Marketplace | main | 1abc931 (2026-12-06) | 71 |
| EMR | main | 7fa41d5 (2026-12-07) | 640 |

## 2. Test results (what was actually run)

| Repo | Command | Result |
|------|---------|--------|
| CCIS | `node --test` | 2256 tests: **2221 pass, 0 fail**, 33 skipped, 2 todo |
| Studio | `node --test` | 754 tests: **738 pass, 2 fail**, 14 skipped |
| Marketplace | `node --test test/*.test.js` | 69 tests: **41 pass, 0 fail**, 28 skipped |
| Marketplace | `node scripts/check-market.js --ccis ../ccis` | `market check passed` |
| EMR | not run | Needs PostgreSQL (`TEST_DATABASE_URL`); none in this sandbox. 208 test files exist. **Unverified.** |

### The 2 Studio failures
1. `test/ccis-validator-graph.test.js:56` fails with ENOENT on `ccis/examples/snake/snake-documentation.pathway.json`. That path does not exist inside the Studio repo (CCIS is vendored under `vendor/ccis/`). Likely the test expects a sibling CCIS checkout; root cause not confirmed.
2. `test/pathway-sections-order.test.js` fails at import: `src/pathway-sections-view.js` does not export `ORDER_NOTE`, which the test imports. A real source/test mismatch; either the export is missing or the test is ahead of the source.

Neither was fixed in this task (audit only).

## 3. Marketplace count: 28 vs 26 is not a bug
`index.json` has 28 **entries**; the catalogue counts **artefacts**. Two artefacts have two versions each (`snake.bite-to-antivenom-interval`, `snake.clotting-documentation-completeness`), so 26 artefacts = 28 entries. Catalogue total: 61 (26 CCIS + 35 FHIR). Index by type: 12 elements, 10 analytics, 5 pathways, 1 group (entries). The README prose ("11 elements ... six analytics") does not match these numbers; not investigated.

## 4. Corrections to the earlier audit (from pasted chat)

| Earlier claim | Finding |
|---------------|---------|
| EMR synthetic generator S1-S4 implemented | **Not true.** `EMR_CHANGE_TASKS.md` lists S1-S8 all unticked, log says "Plan written, no code changed" (2026-12-07). No synthetic source files in EMR git. The seed counts quoted earlier (50 patients, etc.) are plan targets, not results. |
| No native CCIS cohort capability | **Partly wrong.** CCIS has `ccis-cohort.js`, `ccis-cohort-mask.js`, `ccis-cohort-record.js`: a pure three-valued cohort *eligibility* evaluator (row 5.5a). Aggregations (funnels, time-to-stage, flag rates) were not found; to confirm in T10. |
| No relationship concept | **Partly wrong.** The CCIS element schema has `relationships` (kinds `derived-from`, `part-of`, `refines`, `requires`, between field keys inside one element). That is intra-element, not a cross-artefact connectome. T2 must extend, not clash with it. |
| Studio has no tracking process | **Wrong.** Studio already has `STUDIO_TASK_TRACKER.md` with a "do next" protocol, `plan-chunks/`, and `DECISIONS.md`. See section 5. |
| Marketplace encyclopedia is a roadmap | Confirmed: `ENCYCLOPEDIA_PLAN.md` has 11 unticked items, 0 ticked. |

## 5. Overlap with the existing tracker (needs your decision)
`STUDIO_TASK_TRACKER.md` already drives all four repos with the same style of protocol (trigger "do next", one row per session, chunk files, zip delivery named `eco-<id>-<date>.zip`, rule that tests never be claimed unless seen, owner rows, LOCKED phases). It has rows A-K and about 60 rows in the Studio phase alone. `PLAN.md` would be a second, parallel tracker. Recommended: keep `PLAN.md` as the short strategy layer (vision, layers, decisions, Now list) and add the connectome work as new rows in `STUDIO_TASK_TRACKER.md`, which stays the single place that says what is DONE.

## 6. Notes useful for later tasks
- EMR LLM: `modules/91-llm.js` (227 lines, browser-side). Providers `openrouter` and `anthropic`; whitelisted, de-identified payload (diagnosis, library item titles/ids, instructions); request preview before send; key supplied by the page. Candidate for T26.
- EMR FHIR/code files: `fhir-allergy.js`, `fhir-condition.js`, `fhir-observation.js`, `fhir-medication-request.js`, `fhir-service-request.js`, `fhir-export-route.js`, `local-terms.js`, `code-settings.js`, `term-verify.js`. FHIR *export of patient data* may belong in EMR; T25 must decide.
- Other repos named in the Studio tracker: CIP (Contextual Interaction Platform, scaffold only) and PHR (empty). The legacy FHIR case and cohort apps are referenced by Marketplace.
