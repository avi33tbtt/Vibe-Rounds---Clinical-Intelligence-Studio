# Chunk D15a: wire pathway contexts into the longitudinal route

Prototype. Synthetic data only. Not for clinical use. Repo: EMR. Needs: D15 (DONE). Next: D16 (explorer by concept). Rules: ED-96, ED-97, ED-98 (new, below), Studio rules 5, 6, 9; EMR `01-core.md` (server enforces; read only). Split from tracker D15 (rule 6).

## Probe result (real files)
- `patient-longitudinal.js` (74 lines): `readCasePins` (lines 17 to 26) joins `case_applied_pathways ap` and `pathways pw` but not the version; pins are `{ setSlug, pathwaySlug, active }`. `parseContexts` (lines 29 to 35) checks keys against the built-in `CONTEXTS`; `annotate`, `filterByContexts`, `contextCounts` and `available` all use the built-ins (lines 58 to 70). No contexts are passed today.
- `ap.pathway_version_id` points at `pathway_versions pv`, whose `contexts` jsonb (D4, D8) is `[{ id, label, elements }]` or NULL for a hand-made pathway.
- D8 accepts any number of contexts (`Array.isArray(b.contexts)` only), so `available` could grow without bound. `contextDefs` (D15, `context-map.js`) has no cap.
- The page already escapes labels (`modules/79-longitudinal.js` lines 64, 86, 107 use `escA`); no page change is needed.

## What to build
1. `patient-longitudinal.js`: add `LEFT JOIN pathway_versions pv ON pv.id = ap.pathway_version_id` and select `pv.contexts`; each pin gets `contexts: Array.isArray(x.contexts) ? x.contexts : null` (a plain pin or hand-made pathway gives null). After the patient check, build `defs = contextDefs(pins)`; `parseContexts(v, defs)` validates keys against `defs.keys`; the 400 message lists `defs.keys`; pass `defs` to `annotate`, `filterByContexts`, `contextCounts`; `available` = `defs.keys.map(k => ({ key: k, label: defs.labels[k] }))`. The context check moves after the patient lookup, so an unknown patient with a bad `context` is now 404, not 400 (the R9 tests use a real patient there; confirm).
2. `context-map.js`, `contextDefs` only (ED-98): use at most the first 20 valid contexts of one pin, and at most 50 package keys in total (after the sort). One or two lines.
No migration, no new route, no page change, no dependency. The audit row keeps counts and keys only.

## Files to read
`patient-longitudinal.js` all 74 lines; `context-map.js` lines 38 to 65 (`contextDefs`); `test/patient-longitudinal.test.js` lines 1 to 46 and 95 to 109 (harness, pins, a pathway-applied pin); `test/package-pathway-accept.test.js` lines 1 to 60 (how a package pathway with contexts is made and published through the real routes).

## Files to change
Edit: `patient-longitudinal.js`, `context-map.js`, `EMR_TASK_TRACKER.md` (mirror `ECO-D15a`). New: `test/patient-longitudinal-pathway.test.js`. If a package-pathway fixture is too long for the test, put it in a helper inside the test file; do not edit existing tests.

## Tests (at most 8, real server and PostgreSQL via `TEST_DATABASE_URL`)
1. A package pathway with context `renal` listing a set: `?context=renal` returns that set's observation with reason `pathway:<slug>/renal`; `available` has `renal` and its label.
2. A covered set in the built-in list but in no pathway context is `unmapped` (no built-in condition).
3. A hand-made pathway pin (contexts null) and a plain pin keep the built-in output exactly.
4. Another patient's package context is not in this patient's `available`, counts or events.
5. A withdrawn pathway pin: its key is not in `available`.
6. An unknown key is 400 with the key list; a package key is accepted; unknown patient with a bad key is 404.
7. 60 contexts in one pathway: at most 20 count for that pin, and `available` has at most 50 package keys.
8. Counts for the package key match the events in the overall view; the audit row holds keys and counts only.
At most 3 breakage checks (drop `defs` in the filter, drop the cap, read another patient's pins). Run: new test, `patient-longitudinal`, `longitudinal-page`, `context-map`, `context-map-pathway`, `package-pathway-accept`, `safety-routes` (known baseline failure: audit coverage test 7).

## Size guard
2 small module edits (about 15 lines), 1 test. STOP and split if an existing longitudinal test must change.

## Safety notes
Read only. A package label is untrusted plain text (capped, no markup); the page escapes it. A package context never changes a built-in label (ED-96). Unplaced stays `unmapped`. Demo content (ED-2).

## Context impact
Reads about 10 KB; adds about 6 KB.
