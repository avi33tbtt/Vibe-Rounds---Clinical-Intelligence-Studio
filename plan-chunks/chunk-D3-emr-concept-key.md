# Chunk D3: `concept_key` on element fields and on observations

Prototype. Synthetic data only. Not for clinical use. Repo: EMR. Needs: D2 (DONE). Next: D4 (source and pathway columns). Decision: ED-78 (new, working choice below). Rules: ED-9, ED-12 (owner check comes with D5), Studio rules 5 and 6.

## Probe result (real files)
- `element_set_versions.definition_json` is declarative jsonb; `sets.js` `validateDefinition` allows only keys in `FIELD_KEYS` (lines 31 to 35) and checks each by kind in `check()` (lines 62 to 80, kinds `str:n`, `id`, `bool`, ...). A `concept` key is today refused as unknown. All values must be text, true/false, lists or objects (no numbers, no null).
- `observations` (migration 011, lines 67 to 100) is append-only. `observation_guard` compares the whole row except `status` and the three `error_*` columns, so ANY update of a new column on an existing row raises. Existing rows therefore cannot be back-filled and stay `concept_key` NULL. `emr_app` has table-level `GRANT SELECT, INSERT` plus column-level `UPDATE` on `status` and `error_*`, so a new column needs no grant change.
- Two inserts write observations: record (`observations.js` line 203) and correct (line 243, `INSERT ... SELECT`); both call `fieldOf` first.
- CCIS key format (`ccis-validator-concept.js` line 8): `/^[a-z0-9][a-z0-9._-]{0,63}$/`; the CCIS field `concept.code` is such a key (codeSystem `local`).
- Highest migration is 033; the next free number is 034. No PostgreSQL is installed in the build container: try `apt-get install -y postgresql` and use a scratch database; if that fails, say the DB tests did not run.

## What to build
1. `migrations/034_concept_key.sql`: `ALTER TABLE observations ADD COLUMN concept_key text CHECK (concept_key IS NULL OR concept_key ~ '^[a-z0-9][a-z0-9._-]{0,63}$')`; partial index `observations_concept_idx ON observations (case_id, concept_key, effective_at, id) WHERE concept_key IS NOT NULL`. No back-fill, no grant, no trigger edit (the existing guard already makes the column immutable); no new table.
2. `sets.js`: add `concept: 'key'` to `FIELD_KEYS` and a `key` kind in `check()` using the format above. A field may carry a `concept`; none is required.
3. `observations.js`: `fieldOf` already returns the pinned field; pass `field.concept || null` into both inserts as a new column and parameter (record: new `$` value; correct: a parameter, not a copy from the original row, because the pinned version is immutable). The request body is never read for it.
ED-78 (working choice): the EMR stores the concept as a plain key string in the field (implicitly the `local` code system), not as a CCIS binding object; D5 maps the CCIS `concept.code` to it and refuses any other code system. Old observations keep NULL; reads by concept (D14) use `COALESCE(o.concept_key, <concept from the pinned definition>)`.

## Files to read
`sets.js` lines 28 to 36 and 60 to 80; `observations.js` lines 88 to 94, 186 to 206, 236 to 246; `migrations/011_observations.sql` lines 63 to 70 only; `test/observations.test.js` lines 1 to 40 (pattern, harness); `test/sets.test.js` first test (pattern). 

## Files to change
New: `migrations/034_concept_key.sql`, `test/concept-key.test.js`. Edit: `sets.js`, `observations.js`, `EMR_TASK_TRACKER.md` (mirror row `ECO-D3`). No route is added or changed in shape, so the permission matrix and audit tests do not change; run them anyway.

## Tests (at most 8 cases, `test/concept-key.test.js`, needs PostgreSQL)
1. A set field with `concept: 'pulse-rate'` is accepted; `concept` with capitals, a space, 65 characters or an object is refused with a path.
2. A set without any `concept` still validates (nothing required).
3. A value recorded for a field with a concept stores `concept_key`; the same field without one stores NULL.
4. A body that sends `concept_key` or `conceptKey` is refused or ignored; the stored value is the definition's.
5. A correction row carries the same `concept_key` as the row it corrects.
6. An entered-in-error row keeps its `concept_key`; `UPDATE observations SET concept_key = 'x'` is refused by the guard (also on a NULL row).
7. A `concept_key` of `Bad Key` is refused by the database CHECK.
8. Two sets with the same field concept: both rows stored under one key (no owner check yet, ED-12 comes with D5).
Run these, `test/sets.test.js`, `test/observations.test.js`, `test/safety-migrations.test.js`, `test/safety-routes.test.js`, `test/contracts-pin.test.js`. At most 3 breakage checks (drop the insert parameter, loosen the CHECK, allow the body value).

## Size guard
1 migration, 2 small edits (about 15 lines), 1 test. STOP and split off `D3a` (the observation write path) if the correction `INSERT ... SELECT` needs more than a parameter, or if any existing observations test changes. Never edit an applied migration or disable a guard.

## Safety notes
A concept key is identity only, never a licensed code (ED-7). Missing stays NULL, never '' or 'unknown'. Nothing is cleared for clinical use.

## Context impact
Reads about 8 KB; adds about 7 KB.
