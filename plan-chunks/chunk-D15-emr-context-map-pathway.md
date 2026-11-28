# Chunk D15: pathway contexts in the context map (pure half)

Prototype. Synthetic data only. Not for clinical use. Repo: EMR. Needs: D8, D14 (DONE). Next: D15a (wiring), then D16. Rules: ED-1, ED-12, ED-96, ED-97, Studio rules 5, 6, 9; EMR `01-core.md`. This row is split from the tracker's D15 (rule 6): `context-map.js` is pure; `patient-longitudinal.js` needs the database and becomes D15a.

## Probe result (real files)
- `context-map.js` (129 lines, pure): built-in `CONTEXTS` (diabetes, ckd, hypertension) list set slugs, pathway slugs and problem terms by hand. `membership(event, casePins)` reads pins `{ setSlug, pathwaySlug, active }`; `add()` throws on a key not in `CONTEXTS`; `filterByContexts` and `contextCounts` also use `CONTEXTS` and `CONTEXT_KEYS`.
- D8 stores `pathway_versions.contexts` as a jsonb array of `{ id, label, elements }`; `elements` are EMR set slugs (`package-pathway.js` lines 81 to 91). Hand-made pathways store NULL.
- `patient-longitudinal.js` (74 lines) builds the pins in a query (lines 17 to 25) and calls `annotate`, `filterByContexts`, `contextCounts` (lines 58 to 69). It is NOT changed here.

## What to build
Edit `context-map.js` only (about 35 lines; STOP and split if the file passes 190 lines). The existing exports keep their behaviour when called as before.
1. A pin may also carry `contexts` (the pathway version's array, or null). Add pure `contextDefs(casePins)`: returns `{ keys, labels }`, the built-in keys first, then package context ids from ACTIVE pins sorted by id. A context counts only if `id` matches `^[a-z0-9][a-z0-9._-]{0,63}$`, `label` is plain text (1 to 80 characters, no control characters or markup) and `elements` is a list of strings. Anything else is ignored, never thrown. Label for an id: built-in label first (ED-96), else the first by pathway slug.
2. `membership`, `annotate`, `filterByContexts`, `contextCounts` take an optional last argument `defs` (default: built-ins only, so the R9 tests stay as they are). With `defs`, a package key is valid; an unknown key still throws `ContextError`.
3. Rule (ED-97): a pin is covered when its `contexts` is an array. For a covered pin, the set slug is placed only by the pathway contexts that list it (reason `pathway:<pathwaySlug>/<id>`); the built-in slug lists are not used for that set on that case. A covered set listed in no context follows the old rule for shared sets, else `unmapped`. A pin with `contexts` null or missing, and every problem, allergy or medication term, behaves exactly as today (built-in lists and exact terms). Case-level kinds (`note`, `encounter`, ...) use the same per-pin rule.
No database, clock, network or text guessing. No route, migration or dependency.

## Files to read
`context-map.js` lines 1 to 129; `test/context-map.test.js` lines 1 to 30 (harness and sample pins).

## Files to change
Edit: `context-map.js`, `EMR_TASK_TRACKER.md` (mirror `ECO-D15`). New: `test/context-map-pathway.test.js`.

## Tests (at most 8, pure, no PostgreSQL)
1. A covered pin places its set's observation in the context id with reason `pathway:<slug>/<id>`.
2. A pin with `contexts` null gives exactly the old output for a built-in sample.
3. A covered set that is in the built-in list but in no pathway context gets no built-in condition.
4. A package id equal to a built-in key keeps the built-in label and joins the memberships.
5. Two pathways with the same context id give one key, the first label by slug, each event once.
6. Invalid id, label with markup or 81 characters, non-list elements: ignored, no throw.
7. A withdrawn pin adds no context and no key.
8. `filterByContexts` and `contextCounts` accept a package key with `defs` and throw without it; an unknown key throws either way.
At most 3 breakage checks (use built-ins for a covered pin, accept a bad id, count a withdrawn pin). Run: new test, `context-map`, `context`, `patient-longitudinal` (needs PostgreSQL).

## Size guard
1 module edit (about 35 lines), 1 test. Over 190 lines in `context-map.js`: move the new code into `context-defs.js`.

## Safety notes
Package text is untrusted: labels are plain text, capped, escaped on display (D16). A package never changes a built-in label (ED-96). Missing or unknown membership stays unmapped, never a guess. Demo content (ED-2).

## Context impact
Reads about 8 KB; adds about 6 KB.
