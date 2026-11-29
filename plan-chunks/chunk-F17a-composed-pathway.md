# Chunk F17a: composed pathway in the composition model (Studio repo)

Prototype. Synthetic data only. Not for clinical use.

## Why this row exists
F17 builds the composed element group. F17a adds the second half through the vendored `composePathway` (CCIS B8a): one pathway that lists the group's members, merges the source entry forms (a shared field shows only at its owner), unions contexts and analytics references. Pure model only: no DOM, no page change, `index.html` unchanged. F18 draws it, F19 wires it.

## What exists (vendored, do not edit)
`composePathway({ manifest: { id, name, version, publisher: { name }, standardVersion }, group, pathways, elements, scope, intendedUse, exclusions, stages, extraAnalytics? })` returns `{ ok: false, blockers }` or `{ ok, pathway, bytes, notes }`. Blocker statuses: `missing-text`, `section-conflict`, `no-field-left`, `analytics-conflict`, `analytics-reference-missing`, `analytics-extra-invalid`, `not-canonical`. Text and stages come from the author; nothing clinical is generated.
Studio: `src/composition.js` (F17, 85 lines: `compose`, setters, `COMPOSITION_REFUSALS`), `PLACEHOLDER_STAGE` and `validatePanel` (F12, `src/validate-panel.js`).

## What to build (1 module edit, 1 test)
Edit `src/composition.js` (about 40 lines more, up to 130):
- Text names added: `pathwayId`, `pathwayName`, `pathwayVersion`, `scope`, `intendedUse`; new list `pathwayExclusions` with `setPathwayExclusions(c, lines)`. Publisher name and standard version are shared with the group. Existing F17 behaviour and refusal codes stay unchanged.
- Stages: one placeholder stage from `PLACEHOLDER_STAGE`, not edited here (as F14, ED-163).
- `composeAll(c, sources)` returns `{ group, pathway }`, deep-frozen: `group` is the F17 `compose` result; `pathway` is the `composePathway` result, or `null` with `pathwayNote` (code `C-004`, fixed sentence "Resolve the owner revisions and build the group first.") when the group is not `ok` and `ready`. ED-167: the pathway is built only from a ready group.
- `extraAnalytics` is not offered in F17a (needs analytics ids from F20); the CCIS references union still applies.

## Files to read (5 at most)
This tracker; `plan-chunks/01-core.md`; `src/composition.js`; `vendor/ccis/ccis-compose-pathway.js` lines 13 to 30; `test/composition.test.js` lines 1 to 30 (fixtures).

## Files to change
Edit: `src/composition.js`, `test/composition.test.js` is left alone; new `test/composition-pathway.test.js`; `CHANGELOG.md`, tracker, `DECISIONS.md` (ED-167 only). No dependency.

## Tests (at most 8 cases; no DOM)
1 new setters accept known names only; F17 tests still pass. 2 a ready group plus good text gives a pathway whose elements equal the group members, bytes canonical and equal twice. 3 missing `scope` gives a `missing-text` blocker while the group result is still returned. 4 a group not ready (owner revisions open) gives `pathway: null` and `C-004`. 5 a shared concept's user element shows without the shared field in its entry-form item (owner keeps it). 6 two source pathways with one section id and different labels give `section-conflict`. 7 contexts of both sources are unioned; the built pathway passes `validatePanel` with the elements and the group known (if it does not, report that, do not weaken the test). 8 results frozen, inputs unchanged, a hostile id appears only as data.

## Tests to run
The new test, `composition`, `pathway-form`, then `node --test` and `npm run build:check`. At most 3 breakage checks: skip the `ready` condition (case 4); pass `group: {}` (case 2); drop `pathwayExclusions` (case 3). Restore each.

## Size guard
`composition.js` about 130 lines; past 160, STOP and move the pathway half into `src/composition-pathway.js` (F17b).

## Safety notes
Ids and CCIS blocker messages are untrusted data, shown later only through `textContent`. By reference, never by copy; matching by concept key (core rule 5). No FHIR (ED-20).

## Context impact
F18 shows `{ group, pathway }`, the report and the choices; F19 adds Save of the group and the pathway to the workspace.
