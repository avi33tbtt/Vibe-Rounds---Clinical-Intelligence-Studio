# Chunk D4: source artefact columns and pathway `entry_form` / `contexts`

Prototype. Synthetic data only. Not for clinical use. Repo: EMR. Needs: D3 (DONE). Next: D5 (pure package import). Decision: ED-79 (new, working choice below). Rules: ED-5, ED-17, Studio rules 5, 7 and 9.

## Probe result (real files)
- `element_set_versions` (007, lines 17 to 33): guard `element_set_version_guard` (lines 41 to 58) freezes `definition_json`, `checksum`, `schema_version`, publisher only once the version is published. `emr_app` has `SELECT, INSERT` plus column `UPDATE (status, published_*, retired_*)` and `(submitted_*, lint_json)` (008). A new column needs no grant.
- `pathway_versions` (013, lines 19 to 33): guard `pathway_version_guard` (lines 105 to 129) freezes `title`, `description`, `checksum` at ALL statuses, not only after publish. It does not name any other column, so a new column would stay editable unless the guard is replaced.
- Pathway checksum (`pathways.js` lines 62 to 66, 102, 163, 191) covers title, description and ordered steps only, and is re-verified at publish. Adding `entry_form` to it now would break the check on old rows.
- CCIS pathway schema (`contracts/pathway.schema.json`): `entryForm` is an object, `contexts` a non-empty array. Neither carries a number rule or threshold. Source id and version are not in the schema properties; they come from the artefact manifest (D5 reads them).
- Highest migration is 034; next free is 035.

## What to build
1. `migrations/035_source_columns.sql`:
   - `element_set_versions`: add `source_artefact_id text`, `source_version text`, `source_checksum text`, all nullable; CHECKs: all three NULL or all three set; id `^[a-z0-9][a-z0-9._-]{0,63}$`; version length 1 to 64; checksum `^[0-9a-f]{64}$`.
   - `pathway_versions`: the same three columns and CHECKs, plus `entry_form jsonb` and `contexts jsonb` (nullable; `jsonb_typeof` is `object` and `array`).
   - `CREATE OR REPLACE` both guard functions, copying the existing bodies and adding: the three source columns can never change (any status); on `pathway_versions` also `entry_form` and `contexts` can never change (any status). No other behaviour changes.
   - Partial index on `(source_artefact_id, source_version)` for both tables, `WHERE source_artefact_id IS NOT NULL`. No grant, no new table, no trigger added or dropped.
2. No code edit. Writes arrive in D7 and D8.

ED-79 (working choice): the new columns are insert-only and immutable at every status (stricter than the set guard today, same as pathway content). Old rows stay NULL; nothing is back-filled. D8 must add `entry_form` and `contexts` to the pathway checksum only when they are not NULL, so old checksums stay valid.

## Files to read
`migrations/007_element_sets.sql` lines 41 to 58; `migrations/013_pathways.sql` lines 19 to 33 and 105 to 129; `test/concept-key.test.js` lines 1 to 30 and the guard case (direct SQL pattern); `test/helpers.js` exports only.

## Files to change
New: `migrations/035_source_columns.sql`, `test/source-columns.test.js`. Edit: `EMR_TASK_TRACKER.md` (mirror row `ECO-D4`). No route changes; run the permission matrix and audit tests anyway.

## Tests (at most 8 cases, needs PostgreSQL)
1. A set version and a pathway version insert with all three source columns; read back unchanged.
2. Only one or two source columns set: refused by CHECK (both tables).
3. Bad id (capitals, 65 characters), empty version, bad checksum: refused.
4. `UPDATE` of any source column on a draft and on a published set version raises.
5. `UPDATE` of `entry_form` or `contexts` on a draft pathway version raises; wrong JSON type is refused at insert.
6. Draft to published still works on a row with source columns; old rows stay NULL.
7. `emr_app` cannot update the new columns (no grant); DELETE still refused.
8. Upgrade from 034 keeps existing rows (use the pattern in `safety-migrations.test.js`).
Run these plus `sets.test.js`, `pathways.test.js`, `safety-migrations.test.js`, `safety-routes.test.js`, `contracts-pin.test.js`. At most 3 breakage checks (drop one CHECK, remove a guard clause, grant UPDATE).

## Size guard
1 migration, 1 test. STOP and split off `D4a` (pathway columns) if the replaced guards need more than the clauses above, or if any existing test changes. Never edit an applied migration or disable a guard.

## Safety notes
Source columns record where content came from; they never authorise anything. The checksum is the artefact's, not recomputed. Text from a package stays untrusted (D5).

## Context impact
Reads about 7 KB; adds about 6 KB.
