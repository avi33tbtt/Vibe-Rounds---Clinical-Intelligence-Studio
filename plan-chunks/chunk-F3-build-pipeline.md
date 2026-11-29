# Chunk F3: SHA-256, esbuild pipeline, strict CSP shell page (Studio repo)

Prototype. Synthetic data only. Not for clinical use.

## Why this row exists
ED-4: the Studio is static and serverless, one hashed inline script, strict CSP. Every later screen (F6 on) is bundled by this pipeline. `checksumOf` in the vendored `ccis-compile.js` uses `node:crypto` synchronously, so the browser bundle needs a pure synchronous SHA-256 in its place. CCIS did the same in row 3.8; F3 follows that pattern and does not import from the CCIS repo.

## Needs your OK before the build
One dependency: `esbuild`, a devDependency pinned to an exact version (no `^`). Proposal: `0.28.2`, the same pin CCIS uses. Say "OK esbuild" (or name another version). F3 also adds `package-lock.json` and an `npm ci` step to CI (F1 left it out until now). You run `npm ci` after pulling. Nothing else is added.

## What to build (2 modules, 1 script, 1 test, small assets)
- `src/sha256.js`: pure, synchronous SHA-256 of a UTF-8 string, hex out. No Node, no DOM, no clock. Studio-owned code, written to the standard algorithm and checked against `node:crypto` in the test.
- `src/studio-app.js`: the entry stub only: writes the banner and a "no screens yet" line into the page, nothing stored in the browser. F7 replaces the stub with the catalogue wiring.
- `src/studio-app.template.html` and `src/studio-app.css`: shell with `{{CSP}}`, `{{STYLE}}`, `{{SCRIPT}}`; visible banner "Prototype. Synthetic data only. Not for clinical use."; generated-file comment.
- `scripts/build-app.js`: `node scripts/build-app.js` writes `index.html`; `--check` rebuilds in memory and fails if `index.html` differs (writes nothing); `--out <path>` for tests. Exports pure `bundleScript()` and `buildApp()`. esbuild: one classic IIFE, not minified, target es2022, `alias: { 'node:crypto': src/sha256.js }` (the alias path must give the same `createHash(...).update(text,'utf8').digest('hex')` shape; the script wraps `src/sha256.js` in a small `src/crypto-shim.js` only if the shape differs, counted as a third module). Refuse a bundle containing `</script`. Function replacers, not string replacement (the bundle holds `$&`).
- CSP: `default-src 'none'; script-src 'sha256-<script>'; style-src 'sha256-<style>'`, every other fetch directive `'none'`, `script-src-attr 'none'; style-src-attr 'none'`. No `connect-src` address: the Studio loads and saves files through the file input and Blob download only.
- `package.json`: script `"build": "node scripts/build-app.js"`; devDependency; `.github/workflows/ci.yml`: `npm ci`, then `npm test`.
- Committed output: `index.html` (generated).

## Files to read (5 at most)
This tracker; `plan-chunks/01-core.md`; `package.json`; CCIS `scripts/build-app.js` (whole, 4 KB) and `ccis-sha256.js` lines 1 to 12 and the exported function.

## Tests (at most 8 cases, `test/build-app.test.js`)
`src/sha256.js` equals `node:crypto` on the standard vectors, a multi-block string and non-ASCII text; `index.html` equals a fresh build (`--check`); the CSP hashes equal the SHA-256 of the inline script and style actually in the page; the page has no `<script src`, no external link, no `on...=` attribute; the bundle contains no `node:crypto` import; the banner is visible in the page text; a tampered copy fails `--check`; the build script has no network, clock or randomness. Bundle run in jsdom is not needed yet (F6).

## Tests to run
The new test and `node --test`. At most 3 breakage checks: change one byte of `index.html`; edit one CSP hash; break one SHA-256 constant. Each must fail, then restore.

## Size guard
2 modules (plus the shim only if needed), 1 script, 1 test, template and CSS. If the shim is needed and the total exceeds 3 modules, STOP and split the stub entry to F3a.

## Safety notes
No storage APIs, no network. The shell shows only fixed strings. Synthetic content only.

## Context impact
F4 onward add model modules under `src/`; each screen row rebuilds `index.html` with `npm run build`. `vendor/ccis/` is bundled as is, never edited.
