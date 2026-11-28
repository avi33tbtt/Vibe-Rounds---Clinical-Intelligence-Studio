# Chunk D22a: dismiss a rule prompt with a reason (tracker D22a, split from D22)

Prototype. Synthetic data only. Not for clinical use. Repo: EMR. Needs: D21 (DONE). Next: D22 (the prompts panel needs the dismissal data and route). Rules: ED-6, ED-124, ED-125, ED-126 (new); Studio rules 4, 6, 12, 13; EMR `01-core.md` (no DELETE or TRUNCATE grants, next free migration, matrix and audit tests, actor from the session).

## Why split (rule 6)
D22 as written is a page module plus a dismissal that needs storage, a route, permission and audit. That is more than "1 page module, 1 test". D22a is the server half (migration, route, list edit); D22 stays the page.

## What to build
1. Migration `042_rule_dismissals.sql` (041 is the last). Table `rule_dismissals`, append-only like `rule_fires`: `id bigserial`, `rule_fire_id bigint NOT NULL UNIQUE REFERENCES rule_fires(id)`, `reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 1 AND 1000)`, `dismissed_by integer NOT NULL REFERENCES users(id)` (session), `dismissed_at timestamptz DEFAULT clock_timestamp()`. Triggers `forbid_change()` for UPDATE, DELETE, TRUNCATE. Grants: SELECT, INSERT, sequence USAGE for `emr_app`. A dismissal covers ONE logged prompt; the next run logs a new prompt, which is shown again (no silent mute).
2. `rule-dismiss.js` (at most 40 lines): `POST /api/rule-fires/:id/dismiss` behind `context:read` (ED-126: admin and doctor, as the run). Body is exactly `{ reason }` (a string; any other key 400 `unknown_parameter`; blank or over 1000 characters 400). Id check and 404 when the fire is missing. Duplicate: 409 `already_dismissed`. Insert and audit `rule_fire.dismiss` in one transaction; audit detail has `fireId`, `caseId`, `reasonLength` only, never the reason text. Returns `{ dismissalId }`.
3. `rule-fires.js` (edit, at most 6 lines): the list also returns `dismissed: null | { by, at, reason }` per row (LEFT JOIN `rule_dismissals`, `users`). Existing key set test in `rule-fires.test.js` gains `dismissed`.
4. `app.js` (2 lines): mount.

## Files to read at build (5 max)
`migrations/041_rule_fires.sql`; `rule-fires.js` (whole, 21 lines); `rule-pack-review.js` lines 1 to 40 (a decision with a reason, 409 pattern, audit with `reasonLength`); `test/safety-routes.test.js` lines 50 to 56 (matrix); `test/rule-fires.test.js` lines 1 to 60 (fixture to copy). Grep for the rest.

## Files to change
New: migration, `rule-dismiss.js`, `test/rule-dismiss.test.js`. Edit: `rule-fires.js`, `app.js`, `test/rule-fires.test.js` (key set), `test/safety-data.test.js` (list `rule_dismissals` as clinical), `test/safety-routes.test.js` (matrix row `POST /api/rule-fires/:id/dismiss`, guard `context:read`; plus an audit-coverage step if the step list can run, else name it unrun), `EMR_TASK_TRACKER.md` mirror row. The 2 baseline failures (`safety-routes` audit coverage, `safety-data` table classification) are named, not fixed.

## Tests: `test/rule-dismiss.test.js` (at most 8 cases)
Needs `TEST_DATABASE_URL`. Fixture: copy the pack and pathway helpers of `test/rule-fires.test.js` (its `missingRule` fires with no data). 1 dismiss writes a row with the session user; 2 the list shows `dismissed` with the reason; 3 a second dismissal is 409; 4 blank, long and extra-key bodies are 400; 5 nurse 403, unknown fire 404; 6 audit has counts and no reason text; 7 UPDATE, DELETE and TRUNCATE refused, `emr_app` holds SELECT and INSERT only; 8 a new run after a dismissal logs a new, undismissed prompt.

## Size guard
1 migration, 1 routes file, 1 test file, 2 small edits. STOP and split if `rule-dismiss.js` passes 40 lines or `rule-fires.js` edit passes 6 lines.

## Safety notes
Synthetic content (ED-2). The reason is the clinician's own text; it is shown in the list but never audited. A dismissal never changes a rule, a pack or a pin, and never hides later prompts. Data-quality prompts only (ED-6).

## Decisions to add on build (at most 3, prefix ED-)
ED-126: dismissal reuses `context:read` and covers one logged prompt only. ED-127: D22 is split; D22a is the server half.
