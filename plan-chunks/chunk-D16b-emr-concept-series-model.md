# Chunk D16b: pure series-by-concept model for the longitudinal page

Prototype. Synthetic data only. Not for clinical use. Repo: EMR. Needs: D16a (DONE: events carry `concept`). Next: D16 (wire the trend selector). Rules: ED-1, ED-95, ED-99, ED-100 (new, below), Studio rules 5, 6, 9; EMR `01-core.md` (server enforces; the page only shows). Split from tracker D16 (rule 6).

## Probe result (real files)
- `modules/79-longitudinal.js` (220 lines): `lgNum` (line 129, a number or a numeric string, else null), `lgWhen` (line 135), `lgSeries` (136 to 147) groups observation events by `fieldKey|unit`, skips entered-in-error, no value, not a number, no time, and drops groups under 2 points. `lgTrend` (148) and `LG.trend` (a group id) use it. Event key is `observation:<id>`; an amended row has `correctsId` (the original's id); the original stays in the list, so today both are plotted (a duplicate point).
- Tests load the whole built page in jsdom (`test/longitudinal-page.test.js` lines 1 to 30: `page()`, `w.eval`). A new root-level script would need `test/html.js` (TAG regex), the static route and two list tests to change: that is wiring, so it belongs to D16. D16b therefore adds the pure functions inside `79-longitudinal.js` and leaves `lgSeries`, `lgTrend` and the wire file untouched.
- Events now carry `concept` (plain key or null; D16a).

## What to build
Add to `79-longitudinal.js`, after `lgSeries`, pure top-level functions (no DOM, no `LG`, no fetch, inputs not changed):
`lgConceptSeries(events)` returns a list of series, sorted by `id`, at most 100:
`{ id, kind: 'concept' | 'field', concept (or null), field (or null), unit, mixedUnits, pts: [{ key, v, t, day }], skipped, superseded, fields: [{ setSlug, fieldKey }] }`.
Rules (ED-100):
1. Only `kind === 'observation'` events with a `fieldKey`. An event whose `concept` is not a plain key (`/^[a-z0-9][a-z0-9._-]{0,63}$/`) counts as no concept.
2. With a concept: group by concept and unit, id `c:<concept>|<unit>`, `kind 'concept'`. If one concept has more than one unit among its events, each unit stays its own series with `mixedUnits: true`; values are never converted or joined (ED-95).
3. Without a concept: group by field and unit, id `f:<field>|<unit>`, `kind 'field'` (as `lgSeries` today).
4. Never plotted and never zero: entered-in-error (`status` or `inError`), no value, not a number (`lgNum` null), no time. They add to `skipped`.
5. A row that another event corrects (its key is `observation:<correctsId>` of a loaded event) is not plotted and counts in `superseded`; the correction is plotted.
6. `fields` lists each distinct set slug and field key once, sorted; `pts` sorted by time then key; a series with under 2 plottable points is dropped (as today).
Use `Map` for grouping (a concept or field named `__proto__` or `constructor` must work). No clinical logic, no threshold, no number in the code.

## Files to read
`modules/79-longitudinal.js` lines 1 to 12 and 96 to 147; `test/longitudinal-page.test.js` lines 1 to 30 (harness); `timeline-projection.js` lines 28 to 56 (event shape).

## Files to change
Edit: `modules/79-longitudinal.js` (about 50 lines added; update the `NAMES` list in the older test only if the module-contents test fails: it should not). `EMR_TASK_TRACKER.md` (mirror `ECO-D16b`). New: `test/lg-concept-series.test.js` (jsdom, same harness; call `w.eval('lgConceptSeries(...)')` with JSON events).

## Tests (at most 8)
1. Two sets share a concept, same unit: one `concept` series, points from both, `fields` lists both.
2. Same concept in two units: two series, both `mixedUnits: true`, no point appears in both.
3. No concept: grouped by field and unit, points equal what `lgSeries` gives for the same events.
4. Entered-in-error, text value, empty value, missing time: skipped and counted, no point with 0.
5. A corrected original is not plotted, counted in `superseded`; its correction is plotted.
6. One plottable point only: no series.
7. Inputs are not changed; output order is stable; a hostile concept (`<img onerror>`) is treated as no concept; hostile `fieldKey` text is carried as data, no throw.
8. Concept and field named `__proto__` and `constructor` group correctly.
At most 3 breakage checks (split by unit removed, superseded filter removed, concept-less events grouped as one concept). Run: new test, `longitudinal-page`, `modules-loading`, `modules-wire`, `safety-routes` (known baseline failure: audit coverage test 7).

## Size guard
1 module edit (about 50 lines), 1 test. STOP and split if `lgSeries` or an existing test must change.

## Safety notes
Display model only: no server call, no storage, no write. A concept is a key, not a clinical claim. Unknown stays unknown (never plotted as 0). Text is data here; the renderer (D16) escapes it. Demo content (ED-2).

## Context impact
Reads about 8 KB; adds about 6 KB.
