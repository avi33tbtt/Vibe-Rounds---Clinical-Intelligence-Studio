# Chunk D16: wire the trend selector to concept series

Prototype. Synthetic data only. Not for clinical use. Repo: EMR. Needs: D16b (DONE: `lgConceptSeries`). Next: D17. Rules: ED-1, ED-95, ED-99, ED-100, ED-101 (new, below), Studio rules 5, 6, 9; EMR `01-core.md` (the page shows, the server decides). Last part of tracker D16 (split in rule 6).

## Probe result (real files)
- `modules/79-longitudinal.js` `lgTrend` (about lines 177 to 200) calls `lgSeries()`; option values are `<field>|<unit>`; `LG.trend` holds that value; `90-wire.js` line 163 `longTrend` stores `el.value` and redraws. The chart code uses `g.field`, `g.unit`, `g.pts`, `g.skipped`.
- `lgConceptSeries` (D16b, lines 149 to 177) gives `{ id, kind, concept, field, unit, mixedUnits, pts, skipped, superseded, fields }`; ids are `c:<concept>|<unit>` or `f:<field>|<unit>`.
- Existing tests expect the old option value for concept-less data: `test/longitudinal-page.test.js` lines 226 to 267 (`'hba1c|%'`, footer text "3 row(s) of this field and unit are not plotted") and `test/longitudinal-browser.test.js` line 116 (`'hba1c|u'`). Those events have no `concept`, so they must behave exactly as today.
- No build step in this repo (page modules load as scripts); nothing to rebuild. `90-wire.js` and `html.js` need no change.

## What to build (`lgTrend` and one small helper only)
1. `const all = lgConceptSeries(LG.events)`; the option value is `lgTrendId(g)`: a concept series keeps `g.id` (`c:...`); a field series gives `<field>|<unit>` (the `f:` prefix removed), except a field key that itself starts with `c:`, which keeps `f:` so a field can never equal a concept option (ED-101). The selected series is `all.find(x => lgTrendId(x) === LG.trend)`.
2. Option label (all through `escA`): concept `<concept> (<unit>) · concept`, plus ` · other units shown separately` when `mixedUnits`; field `<field> (<unit>)` as today.
3. The chart code reads `name = g.kind === 'concept' ? g.concept : g.field` (aria-label and text); points, axes and click-to-drawer stay as they are.
4. Under the chart, only for a concept series: "From: <set>/<field>, ..." (at most 6 pairs, then "and N more"; escaped, plain text); if `mixedUnits`: "This concept is recorded in more than one unit; each unit is its own chart and nothing is converted."; if `superseded`: "N value(s) replaced by a later correction are not plotted." The skipped sentence says "this concept and unit" for a concept series and keeps today's "this field and unit" wording for a field series.
5. `lgSeries` stays (the D16b test uses it). No server, route, migration, dependency or `90-wire.js` change.

## Files to read
`modules/79-longitudinal.js` lines 11 and 149 to 200; `test/longitudinal-page.test.js` lines 1 to 30 and 226 to 267 (harness, `trendBody`); `test/lg-concept-series.test.js` lines 1 to 20.

## Files to change
Edit: `modules/79-longitudinal.js` (about 25 lines), `EMR_TASK_TRACKER.md` (mirror `ECO-D16`). New: `test/longitudinal-concept-page.test.js` (copy the small jsdom harness; do not edit existing tests).

## Tests (at most 8, jsdom, fake fetch)
1. Two sets share a concept: one option `c:lab-a|u`, the chart has points from both, "From:" lists both pairs.
2. One concept in two units: two options, each with the mixed-units line; the chart of one never contains the other's value.
3. Concept-less events: option value is `hba1c|%`, as before.
4. A field named `c:lab` (no concept) and a concept `lab`, same unit: two distinct options.
5. Error, text, empty rows are not plotted or zero; the replaced original is absent from the chart and the superseded line is shown.
6. Hostile concept, field and set names are escaped; no element is created.
7. Choosing a concept option through the real change handler draws the chart; clicking a point opens the drawer.
8. A stale `LG.trend` after a reload (series gone): no chart, no error.
At most 3 breakage checks (back to `lgSeries`, drop the `c:` prefix guard, drop the mixed-units line). Run: new test, `longitudinal-page`, `lg-concept-series`, `modules-loading`, `modules-wire`, `longitudinal-browser` (if a browser runs here; else say so), `safety-routes` (known baseline failure: audit coverage test 7).

## Size guard
1 page edit (about 25 lines), 1 test. STOP and split if an existing test must change.

## Safety notes
Display only; nothing stored or written. A concept is a key, never a clinical claim; the chart states what was recorded, not why. Units never converted or joined. Unknown stays unknown (never zero). Package text is escaped (rule 9). Demo content (ED-2).

## Context impact
Reads about 9 KB; adds about 6 KB.
