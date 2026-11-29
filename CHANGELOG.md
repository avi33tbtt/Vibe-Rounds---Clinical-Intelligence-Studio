# Changelog

## Unreleased

- Scaffold: package, CI, README with banners, scaffold test (row F1).
- Vendored CCIS code with a pinned commit, `scripts/vendor-ccis.js` and a staleness test (row F2).
- Pure SHA-256, esbuild 0.28.2 pipeline, strict-CSP shell page `index.html`, build test (row F3).
- Workspace model: in-memory artefacts, saved and loaded as one checksummed file (row F4).
- Catalogue model: a picked market folder loaded through the CCIS loader and listed by type and version; vendored `ccis-app-market.js` at the same pin (row F5).
- Catalogue view: folder picker and grouped tables, refusal box, ticketed loads, jsdom test; vendored `ccis-app-dom.js`; jsdom 31.0.1 devDependency (row F6).
- Wired the catalogue view into the page: real mount in `studio-app.js`, catalogue section, table and refusal styles, rebuilt `index.html`, built-page jsdom test (row F7).
- Element editor model: form state to a contextual element through the SDK and back, kept members preserved, fixed-sentence errors (row F8).
- Element editor view: form drawn with `textContent` and `.value` only, edits reported through one callback, build errors marked on the named controls, jsdom test; not wired (row F9).
- Wired the element editor into the page: New, Open from the catalogue, edit, Check and build, Save to the in-memory workspace; `editor-state.js`; rebuilt `index.html` (row F10).
- Workspace file buttons: Save workspace (Blob download) and Open workspace (file input, all or nothing), pure `src/workspace-file.js`, jsdom test (row F10a).
- Concept picker: the concepts of a `local` terminology package, a field's `concept` binding set or cleared on a form copy, jsdom test; not wired (row F11).
- Wired the concept picker into the element editor: field select, concept package file input, pick sets `concept` on the form (row F11b); `src/field-concepts.js`; rebuilt `index.html`.
- Concept ownership report: elements from the catalogue and workspace, per-concept owner and users with flags, a warning before a second owner, table view, jsdom test; not wired (row F11a).
- Validate panel model: eight layers, diagnostics grouped by rule id, compile and checksum through the vendored CCIS, fixed sentences; pure, not wired (row F12).
- Validate panel view: eight-layer table, diagnostics by rule id, compile and checksum drawn with `textContent` only, nothing interactive, jsdom test; not wired (row F13).
- Wired the validate panel: Check button after Build, known elements from the catalogue and workspace, ownership report and second-owner and skipped-owner sentences, `src/check-panel.js`; rebuilt `index.html` (row F13a).
- Pathway composer model: new form, pick elements by reference (exact pin), build the pathway through the SDK, open a draft and write it back with kept members; not wired (row F14).
- Pathway contexts in the composer model: add, label, list elements, report against the CCIS agreement rule, additive proposals; `src/pathway-contexts.js`, form carries `contexts`; not wired (row F14a).
- Section editing in the composer model: add, rename, remove (items move), move sections and items, add and remove known section items; `src/pathway-sections.js`; empty sections left out at build; not wired (row F14b).
- Pathway composer view, basics: texts, exclusions, picked elements with add and remove, errors by place, read-only state, `textContent` only, jsdom test; not wired (row F15a).
- Pathway composer view, sections: sections and items with rename, move, add and remove controls reported through one callback, `textContent` only, jsdom test; not wired (row F15b).
- Pathway composer view, contexts: contexts with element checkboxes, add and remove, agreement report table, Propose button, reported through one callback, `textContent` only, jsdom test; not wired (row F15c).
- Pathway edit state: composer view events mapped to the form model (redraw flag), latest element per id, available list, open a pathway from the catalogue; pure `src/pathway-state.js`; not on the page (row F16a).
- Pathway composer mount: the three composer views joined to the pathway edit state, with New, Open from the catalogue, Build, Check and Save to workspace; jsdom test; not on the page (row F16b).
- Wired the pathway composer into the page: template section, one workspace shared with the element editor, Save to workspace for pathways, rebuilt `index.html`, built-page jsdom test (row F16c).
- Composition model: source pathways, owner choice per second-owner concept and the composed element group through the vendored CCIS `composeGroup`; pure, not wired (row F17).
- Composed pathway in the composition model: `composeAll` builds the pathway through CCIS `composePathway` from a ready group only; new text names and pathway exclusions; pure, not on the page (row F17a).
- Composition view, inputs: texts, exclusions and picked pathways with add and remove; jsdom test; not on the page (row F18a).
- Composition view, choices and results: shared-concept table, owner choice per second-owner concept, blockers, revisions, notes and the group and pathway outcomes; jsdom test; not on the page (row F18b).
- Composition mount: inputs and results views joined to the composition model, with New, Compose (recompose after an owner choice) and Save of the group then the pathway; jsdom test; not on the page (row F19a).
- Composition results view keeps Clear choice visible for a chosen owner and lists unused choices (row F18c).
- Composition is on the page: New, Compose and Save of the group then the pathway, sharing the workspace and catalogue with the composer; one shared save (row F19b).
- Analytics attach model: attach, detach and set required or optional on a pathway form; static compatibility report with data readiness not assessed; pathway form holds `analytics` (row F20).
- Analytics attach view: attached packages, add control and static compatibility report, jsdom test, not wired (row F21).
- Wired analytics attach into the pathway composer: packages from catalogue and workspace, static compatibility report after Build, rebuilt `index.html` (row F22).
