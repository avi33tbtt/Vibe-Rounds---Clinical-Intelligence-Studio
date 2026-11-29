# Chunk F19a: composition mount (Studio repo)

Prototype. Synthetic data only. Not for clinical use.

## Why this row exists
F19 (wire composition) needs a mount that joins the two views to the model, as F16b did for the pathway composer. That is a module plus a test, so it is split from the page edit: F19a builds `mountComposition` and tests it on a bare root; F19b puts it on the page. `index.html`, template and `studio-app.js` stay unchanged.

## What exists
- Views: `mountCompositionInputs({ document, root, onEdit })` returns `{ setComposition(c, { available }), showNote, clear }`; `mountCompositionResults({ document, root, onEdit })` returns `{ setResult({ result, choices }), clear }` (`src/composition-view.js`, `src/composition-results-view.js`). Events: `text`, `exclusions`, `pathway-exclusions`, `pick`, `unpick`, `choose`, `clear-choice`.
- Model (`src/composition.js`): `newComposition`, `setCompositionText`, `setCompositionExclusions`, `setPathwayExclusions`, `pickPathway(c, key, available)`, `removePathway`, `chooseOwner(c, concept, element, key)`, `clearChoice`, `pathwaysFrom(sources)`, `composeAll(c, sources)`; each setter returns `{ ok, composition }` or `{ ok:false, code, sentence }`.
- Reuse: `elementsFrom` is inside `composeAll`; sources are `{ catalogue, workspace }`. Pattern to copy: `src/pathway-composer.js` (F16b, 95 lines).

## What to build (1 module, 1 test)
New `src/composition-mount.js`, about 100 lines: `mountComposition({ document, root, getCatalogue, getWorkspace, onSave, say })` returns `{ refill, show }`.
- Layout in `root`: a bar (New composition), the inputs root, a Compose button, the results root, a Save to workspace button.
- State: `c` (null until New), `result` (null until Compose). `sources()` is `{ catalogue: getCatalogue(), workspace: getWorkspace() }`.
- Input events apply the matching setter. A refusal says its fixed sentence through `showNote` and `say` and keeps `c`. An accepted edit sets `result = null` and clears the results view. Only `pick` and `unpick` redraw the inputs (`setComposition`), so a text edit keeps focus.
- Compose button: needs `c`; runs `composeAll(c, sources())`, keeps `result`, draws it with `setResult({ result, choices: c.choices })`, and says one line (group ready, not ready or blocked).
- `choose` and `clear-choice` apply the setter and, when a result exists, recompose so the table shows the new state; the choice event never clears the result view.
- Save: refused with a fixed sentence when there is no result, the group is not `ok` and `ready`, or the pathway is not `ok`. Otherwise `onSave(group.group.group)` then `onSave(pathway.pathway)`; each returns `{ ok, sentence }`; both sentences are said.
- `refill()` redraws the inputs' Add list from the catalogue and workspace (F19b calls it from `onState`). `show(c)` is the one place that resets state.

## Files to read (5 at most)
This tracker; `plan-chunks/01-core.md`; `src/pathway-composer.js`; `src/composition.js` lines 14 to 30 and 95 to 113; `test/pathway-composer.test.js` lines 1 to 40.

## Files to change
New: `src/composition-mount.js`, `test/composition-mount.test.js`. Edit: `CHANGELOG.md`, tracker rows. No dependency; no `DECISIONS.md` row unless a choice is made.

## Tests (at most 8 cases; jsdom, no network or storage)
1 mount draws the bar and the two view roots; New shows the inputs. 2 a text edit keeps the same control node; pick redraws and lists the key. 3 a refused pick (unknown key) says the fixed sentence and keeps `c`. 4 Compose with fewer than two pathways says the C-001 sentence; with two good ones shows the table and "Ready". 5 any accepted edit clears the results. 6 a second-owner pair: Compose shows Not ready or Blocked, `choose` recomposes and shows the revision line. 7 Save is refused before Compose and when not ready; after a ready compose `onSave` is called twice (group, then pathway) and both sentences are said. 8 hostile strings (keys, text) land as text and no node is created.

## Tests to run
The new test, `composition`, `composition-pathway`, the two view tests, then `node --test` and `npm run build:check`. At most 3 breakage checks: redraw on a text edit (case 2); keep the results after an edit (case 5); call `onSave` without a ready group (case 7). Restore each.

## Size guard
Module about 100 lines. Past 150, STOP and move Save into F19c.

## Safety notes
Keys, ids and CCIS messages are untrusted: `textContent` and `.value` only. Nothing is stored, published or sent. No FHIR (ED-20).

## Context impact
F19b adds the template section, one `mountComposition` call in `studio-app.js` (sharing the workspace through `getWorkspace` and `onSave`, `refill` in `onState`), rebuilds, and adds a built-page test.
