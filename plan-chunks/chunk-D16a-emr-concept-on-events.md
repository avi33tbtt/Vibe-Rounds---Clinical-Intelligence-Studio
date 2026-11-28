# Chunk D16a: concept key on longitudinal observation events

Prototype. Synthetic data only. Not for clinical use. Repo: EMR. Needs: D15a (DONE). Next: D16b (pure series by concept), then D16 (wire the page). Rules: ED-1, ED-93 to ED-95, ED-99 (new, below), Studio rules 5, 6, 9; EMR `01-core.md` (server enforces; read only). Split from tracker D16 (rule 6): the explorer needs a concept on each event, a pure series model and the page wiring, which is three rows.

## Probe result (real files)
- The page trend (`modules/79-longitudinal.js` `lgSeries`, lines 136 to 147) groups by `fieldKey|unit`. Events carry no concept, so two sets that share a concept (ED-12) draw two lines.
- `patient-timeline.js` `readPatientEvents` (line 25 on): the observation query (line 31) selects `o.field_key`, `es.slug AS set_slug` and joins `case_applied_sets cs`; the event is built at line 51. No concept anywhere in `patient-timeline.js` or `timeline-projection.js`.
- D14 (`observations.js` lines 304 to 308) already defines a row's concept: `o.concept_key`, else the concept of its field in the pinned definition (old rows have NULL, ED-78). Reuse that rule; do not invent another.
- `timeline-projection.js` lines 46 to 53 copy observation fields one by one (`fieldKey`, `unit`, `value`); a new field must be added there or it is dropped.
- No existing test compares a whole event object (grep of `deepEqual` in the timeline and longitudinal tests: only labels, keys, statuses).

## What to build
1. `patient-timeline.js`: join `element_set_versions sv ON sv.id = cs.element_set_version_id` in the observation query; select `COALESCE(o.concept_key, (SELECT f->>'concept' FROM jsonb_array_elements(CASE WHEN jsonb_typeof(sv.definition_json->'fields') = 'array' THEN sv.definition_json->'fields' ELSE '[]'::jsonb END) f WHERE f->>'id' = o.field_key LIMIT 1)) AS concept`. The event gets `concept: KEY_RE.test(o.concept) ? o.concept : null` with `KEY_RE = /^[a-z0-9][a-z0-9._-]{0,63}$/` (a stored value is untrusted; anything else is null, never an error).
2. `timeline-projection.js`: in the observation branch add `out.concept = e.concept === undefined ? null : e.concept`.
No migration, no new route, no page change, no dependency. The audit rows stay as they are (counts and keys only). Both routes (`/timeline`, `/longitudinal`) gain the field because they share the reader.

## Files to read
`patient-timeline.js` lines 25 to 52; `timeline-projection.js` lines 36 to 56; `observations.js` lines 304 to 308 (the rule to copy); `test/patient-longitudinal-pathway.test.js` lines 1 to 50 (harness, package pathway helper). `test/patient-longitudinal.test.js` lines 1 to 46 for hand-made sets.

## Files to change
Edit: `patient-timeline.js`, `timeline-projection.js`, `EMR_TASK_TRACKER.md` (mirror `ECO-D16a`). New: `test/patient-longitudinal-concept.test.js` (copy the small harness; do not edit existing tests).

## Tests (at most 8, real server and PostgreSQL via `TEST_DATABASE_URL`)
1. A package set with a concept: its observation event has that `concept` in `/longitudinal`.
2. Two package sets that share one concept: both events carry the same key (ED-12).
3. A hand-made set (no concept) and a plain pin: `concept` is null, not missing.
4. A row with its own `concept_key` that differs from the field's current concept: the row's own key wins.
5. A non-observation event (note, problem) has no `concept` member.
6. A field concept in a pinned definition that is not a plain key (set by direct SQL on `definition_json` through the owner pool): the event gets null, no error.
7. `/timeline` carries the same `concept` for the same row as `/longitudinal`.
8. An entered-in-error row (with `?includeErrors=1`) keeps its concept; value and unit unchanged.
At most 3 breakage checks (drop the COALESCE fallback, drop the key filter, drop the projection line). Run: new test, `patient-longitudinal`, `patient-timeline`, `timeline-projection`, `longitudinal-page`, `patient-longitudinal-pathway`, `safety-routes` (known baseline failure: audit coverage test 7).

## Size guard
2 small edits (about 8 lines), 1 test. STOP and split if an existing test must change, or if the join slows the 8-case test noticeably.

## Safety notes
Read only. A concept is a plain key, never shown as clinical meaning. Missing stays null (never "none", 0 or ""). No units merged here (ED-95). Demo content (ED-2).

## Context impact
Reads about 9 KB; adds about 5 KB.
