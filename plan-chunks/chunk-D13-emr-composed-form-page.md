# Chunk D13: page draws the composed form, shared fields once

Prototype. Synthetic data only. Not for clinical use. EMR repo. Needs: D12, D11 (DONE). Next: D14 (observations by concept). Rules: standing rules 5, 6, 9; EMR `01-core.md` (page shows, server enforces).

## Probe result (real files)
- `modules/92-pathway-form.js` (D11): `pfRender()` returns null unless exactly ONE pathway placed the pins (`pfSource`). `renderForms` already calls it. Drawing is inside `pfRender` (sections, `pfElement`, `pfSection`, problem notes, old cards via `formCard` for unplaced pins).
- Pins load in `pinsLoad(c)` (`80-pins.js` line 16) and after apply or withdraw; pins carry `fromPathway`, `fromPathwayVersion`, `srvAs`, `setId`; definitions are in `PIN.defs` (`resolve(a)`).
- A value is written by `fieldHTML`: `data-act="setVal" data-arg=<field id> data-arg2=<set slug>`, so an input always writes to the pin of the set it is drawn for (`vkey(a,f.id)`).
- D12 route returns `{ composed, pathways, form, pins }`; `form.shared` lists `{ concept, owner:{set,field}, users:[{set,field}] }`. Composition happens on the server, so the page needs no copy of `composed-form.js` and no new static route.

## What to build
Edit `modules/92-pathway-form.js` only (grow from 51 to at most 130 lines; STOP and split if over):
1. Extract the drawing part of `pfRender` into `pfDraw(form, pinOf)` (same output for the one-pathway case; D11 tests stay green).
2. Composed state `CF = { key, form, ok }`. `key` = case id plus the sorted `srvAs` of the active pins. In `pfRender`, when `pfSource()` is null and the pins come from two or more pathway (slug, version) pairs: if `CF.key` equals the current key and `CF.ok`, draw `pfDraw(CF.form, pinOf)`; otherwise return null (old form) and, if no request is running for this key, start `cfLoad()`.
3. `cfLoad()`: `GET /api/cases/<id>/composed-form`, once per key (a failure or `composed:false` is remembered for that key, so there is no retry loop). On success, store only if the key is still current and the same case is open (a late answer is dropped), then `renderForms()`. Needs `cases:read`; no other call.
4. A shared field: only the owner field is drawn, with a short note "Also used by: <titles of the user sets>" (titles from the pinned definitions, through `escA`). Its input is the owner set's normal input, so the value is written to the owner set. The user set's own field is not drawn; its stored values are untouched (they are read by concept in D14).
5. Pins the form does not place (`form.unplaced`) and any pin the page has but the answer lacks stay visible as old cards. Plain pins with no pathway also stay as old cards.

## Files to read
`modules/92-pathway-form.js` (whole); `modules/80-pins.js` lines 1 to 22; `modules/20-session.js` lines 7 to 20 (`api`); `test/pathway-form-page.test.js` lines 1 to 40 (setup helper to copy).

## Files to change
`modules/92-pathway-form.js`; new `test/composed-form-page.test.js`; `EMR_TASK_TRACKER.md` (mirror `ECO-D13`). No server file, no migration, no dependency.

## Tests (at most 8, jsdom, fake fetch)
1. Composed answer: sections drawn, the shared field once at the owner with the "Also used by" note.
2. Typing in the owner input posts to the OWNER set's pin.
3. `composed:false` or a failed request: old form unchanged, and no second request for the same key.
4. Withdrawing a pin changes the key and asks again.
5. A late answer for an old key is dropped.
6. Unplaced and plain pins still appear as old cards.
7. Hostile strings in labels, titles and ids are escaped.
8. One-pathway case still draws exactly as D11; no inline handler or browser storage.
At most 3 breakage checks (draw the user field too, keep a stale answer, drop `escA` on the note). Run: new test, `pathway-form-page`, `modules-wire`, `modules-loading`.

## Size guard
1 module edit (at most 130 lines), 1 test. Over that: split the shared-field note into D13a.

## Safety notes
Layout only. No value is merged or copied between sets; each set keeps its own record (B0 section 5). Showing a field once must not hide an applied set. Demo content (ED-2).
