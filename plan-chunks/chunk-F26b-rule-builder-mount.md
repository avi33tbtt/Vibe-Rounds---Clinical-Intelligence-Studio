# Chunk F26b: rule builder mount (Studio repo)

Prototype. Synthetic data only. Not for clinical use.

## Why this row exists
F26a is DONE (pure state). F26b joins the four rule views (F24a, F24b, F24c, F25b) to that state in one mount with New, Open, Build, Check and Save, as F16b did for the pathway composer. Tested in jsdom on a bare root; NOT on the page. F26c puts it on the page.

## What exists
- Views (each `{ document, root, onEdit }`, returning `{ setForm, showErrors, clear }`): `mountRuleBasics` (`src/rule-form-view.js`, `setForm(form, { available })`), `mountRuleList` (`src/rule-form-rules-view.js`, `setForm(form)`), `mountRuleTests` (`src/rule-form-tests-view.js`, `setForm(form, { coverage })`). `mountRuleTester({ document, root, getForm, run })` (`src/rule-tester-view.js`) takes `getForm` and returns `{ clear }`; it has no `setForm`.
- State: `applyRuleEdit(form, edit, pathways)` returns `{ ok, form, redraw, where, code?, sentence? }`; `availablePathways(form, pathways)`; `openRuleFormFromCatalogue(catalogue, key)` (`src/rule-state.js`).
- Model: `newRuleForm`, `rulePackFromForm(form)` (`{ ok, artefact }` or `{ ok: false, errors }`; errors carry `where`) in `src/rule-form.js`; `testCoverage(form)` in `src/rule-form-tests.js`.
- Reuse: `mountCheckPanel` (`src/check-panel.js`; its ownership report reads `fields`), `listByType`, `artefactOf` (`src/catalogue.js`), `listArtefacts`, `getArtefact` (`src/workspace.js`). Pattern to copy: `src/pathway-composer.js`.

## What to build (1 module, 1 test)
New `src/rule-composer.js`, about 110 lines: `mountRuleBuilder({ document, root, getCatalogue, getWorkspace, onSave, say })` returns `{ refill, show }`.
- Layout: bar (New rule pack, select of catalogue rule packs, Open, Save to workspace); basics, rules, tests roots; Build button; Check root; tester root.
- `pathways()`: built pathways from the catalogue (type `pathway`, through `listByType` and `artefactOf`) and from the workspace (manifest type `pathway`); workspace wins on the same key.
- Edits: each view's `onEdit` calls `applyRuleEdit(form, edit, pathways())`. A refusal says its fixed sentence through `say`. Any accepted edit sets `built` to null and clears Check. When `redraw` is true, `redrawAll()` calls the three `setForm`s (`available` from `availablePathways`, `coverage` from `testCoverage(form)`); otherwise nothing is redrawn, so typing keeps focus.
- Build: `rulePackFromForm(form)`; success keeps `built`, says it was not checked yet; failure sends errors to the view that owns the control named by `where` (`inputs`, `parameters`, `text`, `scope`, `form` to basics; `rules` to the list; `tests` to the tests view).
- Check: `mountCheckPanel` with `getBuilt`, `getKnown: () => []`.
- Tester: `mountRuleTester({ getForm: () => form })`. `show()` calls its `clear()`.
- Open: only keys of type `rule-pack` in the catalogue (confirm the group name with `listByType`). Save: refused with a fixed sentence when read-only or not built; else `onSave(built)` returns `{ ok, sentence }`, said as is.
- `refill()` redraws the select; `show(form)` is the one place that resets state.

## Files to read (5 at most)
This tracker; `plan-chunks/01-core.md`; `src/pathway-composer.js` (all); `src/check-panel.js` 24 to 49; `src/rule-state.js` lines 26 to 65.

## Files to change
New: `src/rule-composer.js`, `test/rule-composer.test.js`. Edit: `CHANGELOG.md`, tracker rows. No dependency, no `index.html` change.

## Tests (at most 8 cases; jsdom, no network or storage, as `test/pathway-composer.test.js`)
1 mount draws the bar, three views and tester; New shows an editable form. 2 a text edit keeps the same input node; add-input redraws and lists the row. 3 a refused edit says its fixed sentence and keeps the form. 4 Build on an empty form shows errors on the owning views; a good form says "not checked". 5 Check after Build shows the eight-layer result; any edit clears it. 6 Open a rule pack from a catalogue fixture; a pathway key is refused. 7 Save refused before Build and when read-only; `onSave` called once with the built pack. 8 hostile strings (ids, labels, template with markup) land as text, no node created.

## Tests to run
The new test, then `rule-state`, the four rule view tests, `wire-check`, then `node --test` and `npm run build:check`. At most 3 breakage checks: redraw on a text edit (case 2); skip clearing Check on edit (case 5); call `onSave` without a build (case 7). Restore each.

## Size guard
Module about 110 lines, test about 140. If the module passes 150 lines, or `mountCheckPanel` fails on a pathway-free rule pack, STOP and split: F26b1 builds a small rule-pack check wrapper first.

## Safety notes
Ids, labels, templates and file text are untrusted: `textContent` and `.value` only. No parameter value, threshold or enabled state can be set (rule 3). Nothing is stored, published or sent. No FHIR (ED-20).

## Context impact
F26c adds the template section and one `mountRuleBuilder` call in `studio-app.js`, rebuilds, and adds a built-page test.
