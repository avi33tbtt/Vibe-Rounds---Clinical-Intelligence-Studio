# Chunk D10: pure pathway form model

Prototype. Synthetic data only. Not for clinical use. EMR repo. Needs: D8 (DONE). Next: D10a, then D11. Rules: ED-5, ED-12, standing rules 5, 6 and 9; `docs/PACKAGE-DESIGN.md` sections 3, 7 and 9; EMR `01-core.md` (own model is the system of record; no FHIR).

## Probe result (real files)
- `pathways.js` `VER_COLS` (line 62) does NOT select `entry_form` or `contexts`, so `GET /api/pathways/:id/versions/:n` returns steps only. The pure model can be built now; reading the layout needs a one-line route change: new row D10a (below), not part of D10.
- `sdc.js` is the dual-use pattern: one file, `require('./sdc')` on the server and `<script src="sdc.js">` in the page (app.js line 144 serves it). D10 follows it, so D11 can serve the same copy.
- Set definitions (`definition_json`) and `PIN.defs[...]` hold `{ title, fields:[{ id, label, type, unit, options, derived ... }] }`; field ids are the EMR ids (`x-emrFieldId`).
- `entry_form` (D5a shape): `{ sections:[{ id, label, items:[ { kind:'element', set: slug, fields?: ids, rowGroups?: [ids], visibleByDefault? } | { kind:'section', section, visibleByDefault? } ] }] }`; `contexts`: `[{ id, label, elements: slugs }]`.
- Nav tabs that exist: `problems`, `allergies`, `medications`, `orders`.

## What to build
1. New `pathway-form.js` (UMD like `sdc.js`; STOP and split if over 120 lines): `buildForm({ entryForm, contexts, sets })` where `sets` maps slug to `{ title, fields }` (what the server returned for the pinned versions). No DOM, database, clock, network or random; inputs are never changed; output is plain data.
2. Output: `{ sections:[{ id, label, items:[...] }], contexts:[{ id, label, sets:[slug] }], unplaced:[slug], problems:[{ code, message }] }`.
   - element item: `{ kind:'element', set, title, visible, fields:[{ id, label, type, unit?, options?, derived? }], rows:[[ids]] }`. Fields default to all fields of the set in set order; a `fields` list shows only those, in that order. `rows` are display grouping only.
   - section item: `{ kind:'section', section, tab, visible }` with `tab` from this closed map: `core.problems` to `problems`, `core.allergies` to `allergies`, `core.medications` to `medications`, `core.investigations` to `orders`, `core.care-episode` to `null` (a marker, shows no area, one warning).
3. Nothing is guessed: a set not in `sets`, a field id not in its set, a field placed twice, an unknown section id, more than 30 sets or 200 fields: the item or field is skipped and a `problems` entry with a code is added (`set-missing`, `field-unknown`, `field-twice`, `section-unknown`, `too-large`). Messages never echo package text. A set in `sets` that no item places goes to `unplaced` (not shown, not hidden by magic).
4. Text (labels, titles) is copied as plain strings only; non-strings become empty. Escaping is the renderer's job (D11, rule 9).

## Files to read
`docs/PACKAGE-DESIGN.md` (Studio) sections 3 and 9; `sdc.js` lines 1 to 12 and the last 3 lines; `package-pathway.js` lines 44 to 75 (the layout it writes).

## Files to change
New: `pathway-form.js`, `test/pathway-form.test.js`. Edit: `EMR_TASK_TRACKER.md` (mirror `ECO-D10`). No route, migration, page or dependency.

## Tests (at most 8 cases, no database)
1. Two sets, two sections: items in layout order, default fields in set order.
2. `fields` subset and `rowGroups` kept; a field id outside the set is skipped with `field-unknown`.
3. Section items map to tabs; `core.care-episode` gives `tab:null` and a problem; an unknown id is skipped.
4. Missing set, a field placed twice and an unplaced set give their codes.
5. Contexts keep only sets that exist.
6. Inputs deep-equal their copies afterwards (nothing mutated); same input, same output.
7. Hostile text is kept as a plain string, never evaluated; non-string label becomes `''`; messages contain no package text.
8. Limits: 31 sets gives `too-large`, no crash.
At most 3 breakage checks (default to no fields, drop the field-twice check, mutate the input). Run: the new test and `package-pathway`.

## Size guard
1 module, 1 test. Over 120 lines: split `contexts` into D10b.

## Safety notes
Layout only: no clinical logic, no number. A missing or unknown thing stays visible as a problem, never as a default (rule 6). Demo content (ED-2).
