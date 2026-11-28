# Chunk D14: observations read by concept

Prototype. Synthetic data only. Not for clinical use. Repo: EMR. Needs: D3, D12 (DONE). Next: D15 (contexts). Rules: ED-1, ED-12, ED-78, Studio rules 5 and 6; EMR `01-core.md` (server enforces; a new route updates the matrix and audit tests).

## Probe result (real files)
- `observations.concept_key` (migration 034) is set at write for new rows; old rows are NULL and immutable (guard). Concept of a row = `COALESCE(o.concept_key, <concept of the field in the pinned v.definition_json>)` (ED-78).
- `OBS` and `OBS_FROM` (`observations.js` lines 107 to 111) are local to `mountObservations`; they already join the pinned version `v` and the set `s`. The timeline route (lines 283 to 303) is the pattern: `cases:read`, 404, audit with ids only.
- A correction is a row with `corrects_id`. A row is corrected once; an `entered_in_error` row cannot be corrected (lines 224 to 246). No route yet answers "current value of a concept".

## What to build
Edit `observations.js`, inside `mountObservations` after the timeline (about 50 lines; STOP and split if over 80). Two `cases:read` GET routes:
1. `GET /api/cases/:id/concepts`: one entry per concept, up to 200: `{ concept, current, count, units, mixedUnits, fields: [{ setSlug, fieldKey }] }`, plus `withoutConcept` (head rows whose field has no concept; counted, never dropped silently).
2. `GET /api/cases/:id/concepts/:key`: `{ concept, current, series, superseded, hiddenInError, units, mixedUnits, truncated }`. `series` is the newest `limit` head rows (default 200, max 500, parsed like the timeline), oldest first. Key format `^[a-z0-9][a-z0-9._-]{0,63}$`, else 400. Row shape is the `OBS` columns.
Rules (ED-93): a head row is a row with no correction and status not `entered_in_error`. A correction that is itself entered in error does NOT bring the original back: that chain gives nothing. `current` is the newest head by `effective_at`, then `id`, or null. `superseded` counts non-error rows that have a correction; `hiddenInError` counts the concept's `entered_in_error` rows. A newest `unknown` row is the current value; an older known value is never used instead (ED-94). Different `unit_display` under one concept are listed, never converted or merged: `mixedUnits` is true and D16 must not plot them on one axis (ED-95).
Audit `case.concepts_view` and `case.concept_series_view` on `case`, detail `{ patientId, count }`, no values. No body, no write, no migration, no dependency. Archived cases may be read; unknown case is 404.

## Files to read
`observations.js` lines 1 to 20, 44 to 48, 104 to 114, 224 to 246, 283 to 303; `test/concept-key.test.js` lines 1 to 36 (harness: `publishedSet`, `newCase`, `applied`, `rec`) and 69 to 76 (a correction); `test/safety-routes.test.js` lines 40 to 50 (matrix).

## Files to change
Edit: `observations.js`, `test/safety-routes.test.js` (two matrix rows, `cases:read`), `EMR_TASK_TRACKER.md` (mirror `ECO-D14`). New: `test/concept-reads.test.js`.

## Tests (at most 8, real server and PostgreSQL via `TEST_DATABASE_URL`)
1. Two sets share concept `x`: `current` is the newest by `effective_at` across both; the series has both, each with its own set slug.
2. A corrected original is not in the series; the correction is; `superseded` is 1.
3. A correction marked entered in error: series empty, `current` null, `hiddenInError` 1, `superseded` 1; the list route does not show the concept.
4. A newest `unknown` row is `current` (value null, type `unknown`); the older known value stays in the series.
5. An old row with `concept_key` NULL is found through its pinned field concept.
6. Two units under one concept: both listed, `mixedUnits` true, no number changed.
7. Viewer allowed, anonymous 401, unknown case 404, bad key 400; a field with no concept counts in `withoutConcept`.
8. One audit row per route, actor from the session, no value in the detail.
At most 3 breakage checks (show an error correction's original, skip `unknown`, drop the NULL fallback). Run: new test, `concept-key`, `observations`, `safety-routes` (known baseline failure: audit coverage test 7), `contracts-pin`.

## Size guard
1 routes edit (about 50 lines), 1 test, 2 small edits. Over 80 lines: move the SQL into `concept-reads.js` and keep the routes in `observations.js`.

## Safety notes
Read only. Missing, unknown and entered-in-error are never zero and never filled from an older value (rule 6). Values may be narrative text: D16 escapes them (rule 9). A concept is identity only, never a licensed code (ED-7). Demo content (ED-2).

## Context impact
Reads about 9 KB; adds about 6 KB.
