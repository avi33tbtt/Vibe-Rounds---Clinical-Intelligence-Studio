# Chunk D9: Import tab, "Marketplace package" section

Prototype. Synthetic data only. Not for clinical use. EMR repo. Needs: D8 (DONE). Next: D10. Rules: ED-5, ED-20 (native only, no FHIR), standing rules 6 and 9; EMR `01-core.md` (the server enforces, the page shows).

## Probe result (real files)
- `modules/89-bundles.js` (172 lines) is the FHIR Bundle Import tab: state object `BND`, `bundlesLoad`, `bndPick` (FileReader, 2 MB cap), `bndSend`, `renderBundles`, `bndAccept`, `bndReject`; box `#bundleBox`, pane `#bundles` (emr-enhancer.html line 309), script tag line 539, actions table in `modules/90-wire.js` lines 136 to 142 (`data-act`), nav gated by `srvCan('import:write')`.
- Test pattern: `test/bundle-page.test.js` (jsdom, `pageHtml()`, fake `fetch`, `Srv.user` set by hand).
- Server routes already built: `POST /api/import/packages` (body is the parsed bundle, 201 or 409 with bundle id), `GET /api/import/packages` and `/:id`, `POST /api/import/package-proposals/:id/reject` (`{reason,rowVersion}`), `/accept` (set), `/accept-pathway` (pathway); each takes `rowVersion`.
- Proposal shape: `id, kind ('set'|'pathway'), slug, body, blockers [{path,code,message}], ready, status, row_version`. Import has `bundle_hash, summary, blockers, concept_map`.

## What to build
1. New `modules/91-packages.js` (STOP and split if over 160 lines): state `PKG`, `packagesLoad`, `pkgPick` (file chooser, `.json`, 2 MB cap, FileReader, no network other than our own API), `pkgSend` (parse JSON, object only, POST the parsed file and nothing else), `pkgOpen`, `renderPackages`, `pkgAccept` (set or pathway route by `kind`), `pkgReject` (reason required, up to 1000).
2. Render, all through the existing escape helper `escA`: import list (hash prefix, time, counts), open import with its blockers and the concept map (concept, owner set and field, users, status), then each proposal with kind, slug, status, `ready`, its blockers (code and message), and buttons.
3. Buttons only offered when the server could accept: `status==='staged'`, `ready`, and `srvCan('import:write')` plus `srvCan('sets:write')`. A pathway shows a note: "Publish and review its sets first." The page never decides; a 409 or 422 shows the server's code and message. After accept, reload the import so `row_version` is fresh.
4. Edit `emr-enhancer.html` (about 6 lines): inside pane `#bundles` add `<h3>Import a Marketplace package</h3>`, a hidden file input `pkg_file` (`data-act="pkgPick" data-ev="change"`) and `<div id="packageBox">`; add the script tag after 89. Edit `modules/90-wire.js` (about 6 lines): `pkgChoose, pkgPick, pkgReload, pkgOpen, pkgClose, pkgAccept, pkgReject`. Sign-out and loss of `import:write` reset `PKG` and clear the box (copy `renderBundlesNav` behaviour into one small function called from the same place).
5. No network call at all until a person picks a file; nothing stored in the browser; text from the package is shown only as escaped text (rule 9), never as HTML, links or attributes.

## Files to read
`modules/89-bundles.js` lines 1 to 60 and 92 to 172; `emr-enhancer.html` lines 305 to 315 and 535 to 545; `modules/90-wire.js` lines 130 to 145; `test/bundle-page.test.js` lines 1 to 40.

## Files to change
New: `modules/91-packages.js`, `test/package-page.test.js`. Edit: `emr-enhancer.html`, `modules/90-wire.js`, `EMR_TASK_TRACKER.md` (mirror `ECO-D9`). No server change, no migration, no dependency.

## Tests (at most 8 cases, jsdom, fake fetch)
1. No fetch before a file is chosen; nav and box hidden without `import:write`.
2. Picking a file POSTs the parsed object once to `/api/import/packages`; a 409 with a bundle id opens the first copy.
3. A list and one import render: counts, blockers with codes, concept map rows.
4. Accept buttons: shown for a ready staged set and pathway; absent for blocked, accepted or rejected, and without `sets:write`.
5. Set accept posts to `/accept`, pathway to `/accept-pathway`, body is exactly `{rowVersion}`; the import reloads.
6. Server 409 `member_not_published` shows its message and the sets named.
7. Reject needs a reason; the body is `{reason,rowVersion}` only.
8. Hostile strings (`<img onerror>`, `"><script>`, long text) in slug, blockers, concept names and messages are escaped; no element or attribute is created from them.
At most 3 breakage checks (drop `escA`, offer accept when blocked, fetch before pick). Run: the new test, `bundle-page`, `package-staging`, `safety-routes` (known baseline failures), and the page-size check the repo already has for the HTML.

## Size guard
1 page module, 1 test, 2 small edits. If the module passes 160 lines, split the reject path or the concept map into D9a.

## Safety notes
The page is a viewer for staged proposals; accepting a pathway only makes a draft, publish stays admin-only. No clinical wording is created here. Demo content (ED-2).
