// Row F2: copy the CCIS code the Studio needs into vendor/ccis/ with a pin, and check it offline.
// Prototype. Synthetic data only. Not for clinical use.
//
//   node scripts/vendor-ccis.js --from <CCIS checkout>   copy, write PIN.json and README.md
//   node scripts/vendor-ccis.js --check [--from <checkout>]   verify vendor/ccis/ against PIN.json
//
// Pure functions are exported; disk and git access are only in main(). The script reads a local checkout (no network).
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync, existsSync } from 'node:fs';
import { posix, join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const CCIS_REPO = 'https://github.com/avi33tbtt/Vibe-Rounds---CCIS';
export const BANNER = 'Prototype. Synthetic data only. Not for clinical use.';
export const FIXED_ROOTS = Object.freeze([
  'ccis-sdk.js', 'ccis-validator.js', 'ccis-compile.js', 'ccis-compose.js', 'ccis-compose-group.js',
  'ccis-compose-pathway.js', 'ccis-market.js', 'ccis-app-market.js', 'ccis-compat.js', 'ccis-rules.js', 'ccis-rules-bind.js', 'ccis-app-dom.js',
]);
export const SDK_PART = /^ccis-sdk-[a-z0-9-]+\.js$/;
export const NOT_COPIED = Object.freeze(['PIN.json', 'README.md']);

export const sha256Hex = (bytes) => createHash('sha256').update(bytes).digest('hex');

// Static imports and re-exports: `import x from './a'`, `export * from './a'`, `import './a'`. Comment-only lines are skipped.
export function parseImports(source) {
  const text = source.split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
  const found = [];
  const withFrom = /(?:^|\n)\s*(?:import|export)\s[^;]*?\sfrom\s*['"]([^'"]+)['"]/g;
  const bare = /(?:^|\n)\s*import\s*['"]([^'"]+)['"]/g;
  for (const re of [withFrom, bare]) for (const m of text.matchAll(re)) found.push(m[1]);
  return [...new Set(found)].sort();
}

// Roots plus every relative file they import. readFile(path) returns a string or null. Throws on a missing file or a
// non-relative import other than node:crypto.
export function resolveClosure(readFile, roots) {
  const seen = new Set();
  const queue = [...roots];
  while (queue.length) {
    const p = queue.shift();
    if (seen.has(p)) continue;
    const src = readFile(p);
    if (src === null || src === undefined) throw new Error(`missing file: ${p}`);
    seen.add(p);
    if (!p.endsWith('.js')) continue;
    for (const spec of parseImports(src)) {
      if (spec === 'node:crypto') continue;
      if (!spec.startsWith('./') && !spec.startsWith('../')) throw new Error(`non-relative import in ${p}: ${spec}`);
      queue.push(posix.normalize(posix.join(posix.dirname(p), spec)));
    }
  }
  return [...seen].sort();
}

export function buildPin({ commit, ccisVersion, files }) {
  if (!/^[0-9a-f]{40}$/.test(commit)) throw new Error('commit must be 40 hex characters');
  return {
    repo: CCIS_REPO,
    commit,
    ccisVersion,
    note: 'Copied byte for byte. Do not edit. Regenerate with scripts/vendor-ccis.js.',
    files: Object.keys(files).sort().map((path) => ({ path, bytes: files[path].length, sha256: sha256Hex(files[path]) })),
  };
}

// actual: { path: Buffer } for every file now in vendor/ccis/ except PIN.json and README.md. Returns a list of problems.
export function verifyPin(pin, actual) {
  const problems = [];
  if (!/^[0-9a-f]{40}$/.test(pin.commit ?? '')) problems.push('PIN.json: commit is not 40 hex characters');
  const listed = new Set();
  for (const f of pin.files ?? []) {
    listed.add(f.path);
    const b = actual[f.path];
    if (b === undefined) problems.push(`missing: ${f.path}`);
    else if (b.length !== f.bytes || sha256Hex(b) !== f.sha256) problems.push(`changed: ${f.path}`);
  }
  for (const p of Object.keys(actual)) if (!listed.has(p)) problems.push(`extra: ${p}`);
  return problems;
}

export function readmeText(pin) {
  return `# vendor/ccis\n\n${BANNER}\n\nThese files are copied byte for byte from CCIS (${pin.repo}) at commit ${pin.commit} (CCIS package version ${pin.ccisVersion}).\nDo not edit them. Regenerate with \`node scripts/vendor-ccis.js --from <CCIS checkout>\`. \`PIN.json\` lists every file with its size and SHA-256; \`node scripts/vendor-ccis.js --check\` and \`npm test\` fail if anything differs.\n`;
}

function listFiles(dir, base = dir) {
  const out = [];
  for (const name of readdirSync(dir).sort()) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...listFiles(full, base));
    else out.push(full.slice(base.length + 1).split('\\').join('/'));
  }
  return out;
}

function readVendor(vendorDir) {
  const actual = {};
  for (const p of listFiles(vendorDir)) if (!NOT_COPIED.includes(p)) actual[p] = readFileSync(join(vendorDir, p));
  return actual;
}

const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();

function main(argv) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const vendorDir = join(root, 'vendor', 'ccis');
  const fromAt = argv.indexOf('--from');
  const from = fromAt >= 0 ? resolve(argv[fromAt + 1] ?? '') : null;
  if (argv.includes('--check')) {
    const pin = JSON.parse(readFileSync(join(vendorDir, 'PIN.json'), 'utf8'));
    const problems = verifyPin(pin, readVendor(vendorDir));
    if (from) {
      if (git(from, 'rev-parse', 'HEAD') !== pin.commit) problems.push('checkout is not at the pinned commit');
      for (const f of pin.files) {
        const p = join(from, f.path);
        if (!existsSync(p) || sha256Hex(readFileSync(p)) !== f.sha256) problems.push(`differs from checkout: ${f.path}`);
      }
    }
    if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
    console.log(`vendor/ccis matches PIN.json (${pin.files.length} files, commit ${pin.commit.slice(0, 12)})`);
    return;
  }
  if (!from) { console.error('usage: node scripts/vendor-ccis.js --from <CCIS checkout> | --check [--from <checkout>]'); process.exit(2); }
  if (git(from, 'status', '--porcelain') !== '') { console.error('refused: the CCIS checkout has uncommitted changes'); process.exit(1); }
  const roots = [...FIXED_ROOTS, ...readdirSync(from).filter((n) => SDK_PART.test(n))];
  const paths = resolveClosure((p) => (existsSync(join(from, p)) ? readFileSync(join(from, p), 'utf8') : null), roots);
  const files = {};
  for (const p of paths) files[p] = readFileSync(join(from, p));
  const pin = buildPin({
    commit: git(from, 'rev-parse', 'HEAD'),
    ccisVersion: JSON.parse(readFileSync(join(from, 'package.json'), 'utf8')).version,
    files,
  });
  for (const p of paths) {
    mkdirSync(dirname(join(vendorDir, p)), { recursive: true });
    writeFileSync(join(vendorDir, p), files[p]);
  }
  writeFileSync(join(vendorDir, 'PIN.json'), `${JSON.stringify(pin, null, 2)}\n`);
  writeFileSync(join(vendorDir, 'README.md'), readmeText(pin));
  console.log(`vendored ${paths.length} files, commit ${pin.commit.slice(0, 12)}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main(process.argv.slice(2));
