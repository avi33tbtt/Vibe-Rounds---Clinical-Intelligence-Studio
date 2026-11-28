# Chunk D11: page renders the pathway form for one applied pathway

Prototype. Synthetic data only. Not for clinical use. EMR repo. Needs: D10, D10a (both DONE). Next: D12, D13 (composition of two pathways). Rules: standing rules 5, 6, 9; EMR `01-core.md` (page shows, server enforces).

## Probe result (real files)
- `emr-enhancer.html` `renderForms` (line 1311) draws one card per applied set, calls `fieldHTML(f,a)` (line 1264) per field, and filters with `adaptHidden` and `modeHidden`. It is called from `renderAll` (line 1234).
- A server pin carries `fromPathway` (slug) and `fromPathwayVersion` (`modules/80-pins.js` line 8). The library (`modules/60-library.js` lines 52 to 64) loads each published pathway with `GET /api/pathways/:id/versions/:n`, which now returns `entry_form` and `contexts` (D10a) and stores `{ id: slug, srvPw:{ pathwayId, version, steps } }` in `PATHWAYS`.
- `pathway-form.js` (D10) is dual-use; `app.js` line 144 shows how `sdc.js` is served as a public static route (matrix row in `test/safety-routes.test.js`).
- Resolved set definitions are `PIN.defs['<setId>:<version>']` through `resolve(a)`.

## What to build
1. `app.js` (2 lines): serve `/pathway-form.js` like `/sdc.js`. `test/safety-routes.test.js`: one matrix row `GET /pathway-form.js` public. `emr-enhancer.html`: `<script src="pathway-form.js">` before the modules.
2. `modules/60-library.js` (1 line): each published pathway entry also keeps `layout: v.entry_form ? { entryForm: v.entry_form, contexts: v.contexts || [] } : null`.
3. New `modules/92-pathway-form.js` (STOP and split if over 130 lines): `pfRender()` returns an HTML string or `null`.
   - It returns `null` (old form, unchanged) unless the open case is a server case whose pins come from exactly ONE pathway (slug and version) whose library entry has a `layout`. Two or more pathways: `null` (composition is D12 and D13). Hand-made or built-in sets: `null`.
   - Otherwise: build `sets` (slug to `{ title, fields }`) from `resolve(a)` of the pins of that pathway, call `PathwayForm.buildForm`, and draw each section as a `cd` card with its label. Element items draw a heading (title, "via pathway") and each field through the existing `fieldHTML(f,a)`, after the same `adaptHidden` and `modeHidden` filters. `visible:false` items sit in a closed `<details>`. Section items draw a short note and a button (`pfGoTab`, `data-arg` = the tab, only for the four known tabs) that clicks the existing nav tab; `tab:null` draws the label only.
   - `problems` and `unplaced` sets are shown in a visible note ("not shown: layout problem" by code and count, never package text). Pins of the case that the layout does not place (applied separately) follow as ordinary old cards, so no applied set is ever hidden.
   - All text goes through `escA`.
4. `emr-enhancer.html` `renderForms` (2 lines): after the empty check, `const pf=pfRender();if(pf!==null){area.innerHTML=pf;return}`. `modules/90-wire.js` (1 line): `pfGoTab`.

## Files to read
`emr-enhancer.html` lines 1264 to 1328; `modules/60-library.js` lines 50 to 70; `modules/80-pins.js` lines 1 to 12; `pathway-form.js` (Studio-delivered D10) top 12 lines; `test/pathways-page.test.js` lines 1 to 40 (jsdom case set-up with pins).

## Files to change
New: `modules/92-pathway-form.js`, `test/pathway-form-page.test.js`. Edit: `app.js`, `emr-enhancer.html`, `modules/60-library.js`, `modules/90-wire.js`, `test/safety-routes.test.js` (matrix row), `test/modules-wire.test.js` (script list), `EMR_TASK_TRACKER.md` (mirror `ECO-D11`). No migration, no dependency, no server route beyond the static file.

## Tests (at most 8 cases, jsdom, fake fetch)
1. A package pathway with two sets: sections in layout order, fields drawn once each by `fieldHTML`.
2. No layout, or built-in sets: `pfRender()` is `null` and the old form is byte-for-byte what it was (compare with the old render).
3. Two pathways applied: `null`.
4. Hidden item is inside a closed `details`; section items give a tab button; care-episode gives label only.
5. A pin the layout does not place still appears as an old card.
6. Layout problems show a coded note and never hide an applied set.
7. Hostile strings in labels, titles and ids are escaped; no element or attribute made from them.
8. `/pathway-form.js` is served, loaded before the modules, and no inline handler or browser storage is used.
At most 3 breakage checks (drop `escA`, return a layout for two pathways, hide unplaced pins). Run: new test, `pathways-page`, `modules-wire`, `modules-loading`, `safety-routes` (known baseline failures), `pathway-form`.

## Size guard
1 page module, 1 test, 5 small edits. If over 130 lines, split the section-item notes into D11a.

## Safety notes
Layout only; values and storage are unchanged (same `fieldHTML`, same series). No applied set is hidden. Demo content (ED-2).
