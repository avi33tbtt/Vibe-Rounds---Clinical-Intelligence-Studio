// APP BUILD (row F3): the only file here that touches the disk. Prototype. Synthetic data only. Not for clinical use.
//
//   node scripts/build-app.js           writes index.html
//   node scripts/build-app.js --check   rebuilds in memory and fails if index.html differs (writes nothing)
//   --out <path> names another target file (used by the tests to check a tampered copy)
//
// One classic inline script (esbuild, not minified), `node:crypto` replaced by src/sha256.js in the bundle only,
// the SHA-256 of the script and of the style written into the CSP. No network, no clock.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { buildSync } from 'esbuild';

const here = (p) => new URL(`../${p}`, import.meta.url);
export const OUT = here('index.html');
export const CSP_DIRECTIVES = ['default-src', 'img-src', 'connect-src', 'font-src', 'frame-src', 'object-src', 'base-uri', 'form-action', 'worker-src', 'media-src', 'manifest-src', 'child-src'];
const b64 = (text) => createHash('sha256').update(text, 'utf8').digest('base64');

export function bundleScript() {
  const r = buildSync({
    entryPoints: [fileURLToPath(here('src/studio-app.js'))],
    bundle: true,
    write: false,
    format: 'iife',
    platform: 'browser',
    target: 'es2022',
    minify: false,
    legalComments: 'none',
    alias: { 'node:crypto': fileURLToPath(here('src/sha256.js')) },
    logLevel: 'silent',
  });
  const text = r.outputFiles[0].text;
  if (text.toLowerCase().includes('</script')) throw new Error('The bundle contains "</script"; refusing to inline it.');
  return text;
}

export function buildApp() {
  const script = bundleScript();
  // U3.1, U3.2: the shared design files first (tokens, the page shell, the tour panel), then the Studio-only additions. One inline style, hashed into the CSP as before.
  const style = ['design/tokens.css', 'design/shell.css', 'design/tour.css', 'design/term-help.css', 'src/studio-app.css'].map((f) => readFileSync(here(f), 'utf8')).join('');
  const csp = `default-src 'none'; script-src 'sha256-${b64(script)}'; style-src 'sha256-${b64(style)}'; ` +
    CSP_DIRECTIVES.slice(1).map((d) => `${d} 'none'`).join('; ') + "; script-src-attr 'none'; style-src-attr 'none'";
  const template = readFileSync(here('src/studio-app.template.html'), 'utf8');
  // Function replacers: the bundle holds "$&" and similar, which a string replacement would expand.
  return template.replace('{{CSP}}', () => csp).replace('{{STYLE}}', () => style).replace('{{SCRIPT}}', () => script);
}

export function main(argv = process.argv.slice(2)) {
  const i = argv.indexOf('--out');
  const target = i >= 0 ? pathToFileURL(resolve(argv[i + 1])) : OUT;
  const html = buildApp();
  if (argv.includes('--check')) {
    const now = existsSync(target) ? readFileSync(target, 'utf8') : null;
    if (now !== html) { console.error('index.html is out of date: run npm run build'); process.exit(1); }
    console.log('index.html is up to date');
    return;
  }
  writeFileSync(target, html);
  console.log(`wrote ${fileURLToPath(target)} (${html.length} bytes)`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
