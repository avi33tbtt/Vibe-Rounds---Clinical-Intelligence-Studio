# Chunk F16b: pathway composer mount (Studio repo)

Prototype. Synthetic data only. Not for clinical use.

## Why this row exists
F16a is DONE. F16b joins the three views (F15a to F15c) to that state in one mount with New, Open, Build, Check and Save buttons. Tested in jsdom on a bare root; NOT on the page (`studio-app.js`, template and `index.html` unchanged). F16c puts it on the page.

## What exists
- Views: `mountPathwayBasics`, `mountPathwaySections`, `mountPathwayContexts` (each `{ document, root, onEdit }`, returning `{ setForm, showErrors, clear }`). Basics `setForm(form, { available })`; contexts `setForm(form, { report })`; sections `setForm(form)`.
- State: `applyPathwayEdit(form, edit, elements)` returns `{ ok, form, redraw, code?, sentence? }`; `availableFor(form, elements)`; `openPathwayFromCatalogue(catalogue, key)` (`src/pathway-state.js`).
- Model: `newPathwayForm`, `pathwayFromForm(form)` (`{ ok, artefact }` or `{ ok: false, errors }`) in `src/pathway-form.js`; `contextReport(form, elements)` in `src/pathway-contexts.js`.
- Reuse: `mountCheckPanel` (`src/check-panel.js`), `elementsFrom` (`src/concept-report.js`), `listByType` (`src/catalogue.js`). Pattern to copy: the element editor block in `src/studio-app.js` (lines 33 to 110).

## What to build (1 module, 1 test)
New `src/pathway-composer.js`, pure of the page, about 110 lines:
`mountPathwayComposer({ document, root, getCatalogue, getWorkspace, onSave, say })` returns `{ refill, show }`.
- Layout inside `root`: a bar (New pathway, a select of catalogue pathways, Open, Save to workspace), then the basics, sections and contexts roots, then the Build button and a result line, then the Check panel root.
- `elements()` is `elementsFrom({ catalogue: getCatalogue(), workspace: getWorkspace() })`.
- Edits: each view's `onEdit` calls `applyPathwayEdit(form, edit, elements())`. A refusal says the model's fixed sentence through `say`. `built` is set to null on every accepted edit and the Check panel is cleared. When `redraw` is true, call `redrawAll()` (the three views `setForm`, with `available` and `report` from `contextReport`); otherwise nothing is redrawn (keeps focus). The `propose` edit always redraws.
- Build button: `pathwayFromForm(form)`; success keeps `built` and says it was not checked yet; failure sends the errors to the three views' `showErrors`.
- Check: `mountCheckPanel` with `getBuilt` and `getKnown: elements`. 
- Open: only keys in the catalogue group of type `pathway` (confirm the group name with `listByType`); a read-only form shows the READ_ONLY note.
- Save: refused with a fixed sentence when the form is not editable or nothing was built; else `onSave(built)` returns `{ ok, sentence }` (F16c passes a function that calls `putArtefact` and keeps the new workspace). The sentence from `onSave` is said as is.
- `refill()` redraws the pathway select from the catalogue (F16c calls it from `onState`). `show(form)` is the one place that resets state.

## Files to read (5 at most)
This tracker; `plan-chunks/01-core.md`; `src/pathway-state.js`; `src/check-panel.js`; `src/studio-app.js` lines 33 to 110.

## Files to change
New: `src/pathway-composer.js`, `test/pathway-composer.test.js`. Edit: `CHANGELOG.md`, tracker rows. No dependency, no `index.html` change.

## Tests (at most 8 cases; jsdom, no network or storage, as `test/wire-check.test.js`)
1 mount draws the bar and three views; New shows an editable form. 2 a text edit does not rebuild the controls (same node stays); add-element redraws and lists the id. 3 a refused edit (unknown id) says the fixed sentence and keeps the form. 4 Build on an empty form shows the errors on the views; Build on a good form says "not checked". 5 Check after Build shows the eight-layer result; any edit clears it. 6 Open a pathway from a catalogue fixture shows its elements; a non-pathway key is refused. 7 Save: refused before Build and when read-only; `onSave` called once with the built artefact after Build; its sentence is said. 8 hostile strings (an id, label and context tag with markup) land as text and no node is created.

## Tests to run
The new test, then `pathway-state`, the three pathway view tests, `wire-check`, then `node --test` and `npm run build:check`. At most 3 breakage checks: redraw on a text edit (case 2); skip clearing the Check panel on edit (case 5); call `onSave` without a build (case 7). Restore each.

## Size guard
Module about 110 lines, test about 140. If the module passes 150 lines, or `mountCheckPanel` misbehaves on a pathway (its ownership report reads `fields`), STOP and split: F16b1 builds a small pathway check wrapper first.

## Safety notes
Ids, labels, tags and file text are untrusted: `textContent` and `.value` only. Nothing is stored, published or sent. No FHIR (ED-20).

## Context impact
F16c adds the template section, one `mountPathwayComposer` call in `studio-app.js` (sharing the workspace variable through `getWorkspace` and `onSave`, and `refill` in `onState`), rebuilds, and adds a built-page test.
