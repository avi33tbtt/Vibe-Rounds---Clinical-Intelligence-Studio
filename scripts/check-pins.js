// Task U0.4: do the four apps agree on which CCIS commit they were built against? Synthetic data only. Not for clinical use.
//
//   node scripts/check-pins.js [--root <folder holding the four checkouts>] [--ref <CCIS commit>] [--markdown]
//        [--studio <dir>] [--ccis <dir>] [--emr <dir>] [--marketplace <dir>]
//
// Reads five places and prints one table:
//   Studio       vendor/ccis/PIN.json                 (commit + a hash per copied file)
//   EMR          contracts/SOURCE.json                (commit + a hash per schema)
//   EMR          vendor/ccis/SOURCE.json              (commit + a hash per copied file)
//   Marketplace  .github/workflows/ci.yml             (CCIS_SHA, commit only)
//   CCIS         the checkout itself                  (HEAD, or --ref)
//
// Exit 0: every place names the same commit. Exit 1: they disagree. Exit 2: a checkout or pin file could not be read.
// When they disagree the table also says how far behind each pin is and how many of its copied files are still
// byte-identical to the reference, so you can tell a harmless lag from a real break.
// Pure functions are exported; disk and git access are only in main() and the small helpers under it. No network.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const BANNER = 'Prototype. Synthetic data only. Not for clinical use.';
const SHA40 = /^[0-9a-f]{40}$/;

export const REPO_DIR_NAMES = Object.freeze({
  ccis: ['Vibe-Rounds---CCIS', 'CCIS', 'ccis'],
  emr: ['Vibe-Rounds---EMR-Enhancer-App', 'EMR-Enhancer-App', 'EMR', 'emr'],
  marketplace: ['Vibe-Rounds---Marketplace', 'Marketplace', 'marketplace'],
});

export const sha256Hex = (bytes) => createHash('sha256').update(bytes).digest('hex');
export const short = (c) => (SHA40.test(c || '') ? c.slice(0, 7) : String(c));

// ---- pure: turn each pin file's text into a row {id, where, commit, files} (files: CCIS-root-relative path -> sha256) ----

export function parseStudioPin(text) {
  const j = JSON.parse(text);
  const files = {};
  for (const f of j.files || []) files[f.path] = f.sha256;
  return { id: 'studio', where: 'Studio  vendor/ccis/PIN.json', commit: j.commit, version: j.ccisVersion || null, files };
}

export function parseEmrContracts(text) {
  const j = JSON.parse(text);
  const files = {};
  for (const [name, h] of Object.entries(j.files || {})) files[`ccis/schemas/${name}`] = h;
  return { id: 'emr-contracts', where: 'EMR     contracts/SOURCE.json', commit: j.commit, version: j.standard || null, files };
}

export function parseEmrVendor(text) {
  const j = JSON.parse(text);
  return { id: 'emr-vendor', where: 'EMR     vendor/ccis/SOURCE.json', commit: j.commit, version: j.standard || null, files: { ...(j.files || {}) } };
}

export function parseMarketplaceCi(text) {
  const m = /^[ \t]*CCIS_SHA:[ \t]*([0-9a-fA-F]+)[ \t]*(?:#.*)?$/m.exec(text);
  return { id: 'marketplace', where: 'Market  .github/workflows/ci.yml', commit: m ? m[1].toLowerCase() : null, version: null, files: null };
}

// ---- pure: compare ----

// pins: rows from the parsers. refCommit: the CCIS commit everything is measured against.
// Returns { agree, problems[] }. A row with a missing or malformed commit is a problem, not a silent pass.
export function comparePins(pins, refCommit) {
  const problems = [];
  if (!SHA40.test(refCommit || '')) problems.push('the reference CCIS commit is not 40 hex characters');
  for (const p of pins) {
    if (!SHA40.test(p.commit || '')) problems.push(`${p.where.trim()}: no valid 40-character commit found`);
    else if (p.commit !== refCommit) problems.push(`${p.where.trim()}: names ${short(p.commit)}, reference is ${short(refCommit)}`);
  }
  return { agree: problems.length === 0, problems };
}

// getRefFile(path) -> Buffer | null (the file at the reference commit). Returns {same, different[], missing[]} for one row.
export function compareFiles(files, getRefFile) {
  const out = { total: 0, same: 0, different: [], missing: [] };
  for (const [path, want] of Object.entries(files || {}).sort(([a], [b]) => (a < b ? -1 : 1))) {
    out.total += 1;
    const bytes = getRefFile(path);
    if (bytes === null || bytes === undefined) out.missing.push(path);
    else if (sha256Hex(bytes) === want) out.same += 1;
    else out.different.push(path);
  }
  return out;
}

// rows: [{ where, commit, behind, ancestor, files: compareFiles result | null }, ...]  ->  array of lines
export function renderTable(rows, { refCommit, markdown = false }) {
  const cell = (r) => {
    const parts = [];
    if (r.commit === refCommit) parts.push('this is the reference');
    else if (r.ancestor === false) parts.push('not an ancestor of the reference');
    else if (typeof r.behind === 'number') parts.push(`${r.behind} commit${r.behind === 1 ? '' : 's'} behind`);
    return parts.join(', ');
  };
  const fileCell = (r) => {
    if (!r.files) return r.commit === refCommit ? '' : 'no file hashes to compare';
    const f = r.files;
    let t = `${f.same} of ${f.total} files identical`;
    if (f.different.length) t += `; changed: ${f.different.length}`;
    if (f.missing.length) t += `; gone: ${f.missing.length}`;
    return t;
  };
  const header = ['Where', 'CCIS commit', 'How far from the reference', 'Copied files'];
  const body = rows.map((r) => [r.where.trim(), short(r.commit), cell(r), fileCell(r)]);
  if (markdown) {
    const esc = (s) => String(s).replace(/\|/g, '\\|');
    return [
      `| ${header.join(' | ')} |`,
      `|${header.map(() => '---').join('|')}|`,
      ...body.map((b) => `| ${b.map(esc).join(' | ')} |`),
    ];
  }
  const widths = header.map((h, i) => Math.max(h.length, ...body.map((b) => b[i].length)));
  const line = (cols) => cols.map((c, i) => c.padEnd(widths[i])).join('  ').trimEnd();
  return [line(header), line(widths.map((w) => '-'.repeat(w))), ...body.map(line)];
}

export function parseArgs(argv) {
  const o = { markdown: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--markdown') o.markdown = true;
    else if (['--root', '--ref', '--studio', '--ccis', '--emr', '--marketplace'].includes(a)) {
      if (i + 1 >= argv.length) throw new Error(`${a} needs a value`);
      o[a.slice(2)] = argv[++i];
    } else throw new Error(`unknown option: ${a}`);
  }
  return o;
}

// ---- disk and git (only used by main) ----

const git = (dir, args, opts = {}) => execFileSync('git', ['-C', dir, ...args], { stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024, ...opts });
const gitText = (dir, args) => git(dir, args, { encoding: 'utf8' }).trim();

export function findRepo(root, names) {
  for (const n of names) if (existsSync(join(root, n, '.git')) || existsSync(join(root, n, 'package.json'))) return join(root, n);
  return null;
}

function readRequired(dir, rel, label) {
  const p = join(dir, rel);
  if (!existsSync(p)) throw new Error(`${label}: cannot find ${p}`);
  return readFileSync(p, 'utf8');
}

export function main(argv = process.argv.slice(2), out = (s) => process.stdout.write(`${s}\n`)) {
  let opts;
  try { opts = parseArgs(argv); } catch (e) { out(`check-pins: ${e.message}`); return 2; }
  const here = resolve(fileURLToPath(new URL('../', import.meta.url)));
  const studio = resolve(opts.studio || here);
  const root = resolve(opts.root || join(studio, '..'));
  const dirs = {
    ccis: opts.ccis ? resolve(opts.ccis) : findRepo(root, REPO_DIR_NAMES.ccis),
    emr: opts.emr ? resolve(opts.emr) : findRepo(root, REPO_DIR_NAMES.emr),
    marketplace: opts.marketplace ? resolve(opts.marketplace) : findRepo(root, REPO_DIR_NAMES.marketplace),
  };
  const missing = Object.entries(dirs).filter(([, d]) => !d).map(([k]) => k);
  if (missing.length) {
    out(`check-pins: could not find the ${missing.join(', ')} checkout${missing.length > 1 ? 's' : ''} next to Studio (looked in ${root}).`);
    out('Put the four repositories side by side, or pass --root <folder>, or --ccis / --emr / --marketplace <dir>.');
    return 2;
  }

  let pins, refCommit;
  try {
    pins = [
      parseStudioPin(readRequired(studio, 'vendor/ccis/PIN.json', 'Studio')),
      parseEmrContracts(readRequired(dirs.emr, 'contracts/SOURCE.json', 'EMR')),
      parseEmrVendor(readRequired(dirs.emr, 'vendor/ccis/SOURCE.json', 'EMR')),
      parseMarketplaceCi(readRequired(dirs.marketplace, '.github/workflows/ci.yml', 'Marketplace')),
    ];
    refCommit = opts.ref ? gitText(dirs.ccis, ['rev-parse', '--verify', `${opts.ref}^{commit}`]) : gitText(dirs.ccis, ['rev-parse', 'HEAD']);
  } catch (e) {
    out(`check-pins: ${String(e.message || e).split('\n')[0]}`);
    return 2;
  }

  const refFile = (p) => { try { return git(dirs.ccis, ['show', `${refCommit}:${p}`]); } catch { return null; } };
  const rows = pins.map((p) => {
    const r = { where: p.where, commit: p.commit, behind: null, ancestor: null, files: p.files ? compareFiles(p.files, refFile) : null };
    if (SHA40.test(p.commit || '') && p.commit !== refCommit) {
      try {
        git(dirs.ccis, ['cat-file', '-e', `${p.commit}^{commit}`]);
        try { git(dirs.ccis, ['merge-base', '--is-ancestor', p.commit, refCommit]); r.ancestor = true; r.behind = Number(gitText(dirs.ccis, ['rev-list', '--count', `${p.commit}..${refCommit}`])); } catch { r.ancestor = false; }
      } catch { r.ancestor = false; }
    }
    return r;
  });
  rows.push({ where: 'CCIS    the checkout itself', commit: refCommit, behind: 0, ancestor: true, files: null });

  const verdict = comparePins(pins, refCommit);
  if (!opts.markdown) { out(BANNER); out(`Reference: CCIS ${short(refCommit)}${opts.ref ? ' (from --ref)' : ' (HEAD of the checkout)'}`); out(''); }
  for (const l of renderTable(rows, { refCommit, markdown: opts.markdown })) out(l);
  out('');
  if (verdict.agree) { out('AGREE: every place names the same CCIS commit.'); return 0; }
  out('DISAGREE: the places above do not name the same CCIS commit.');
  for (const p of verdict.problems) out(`  - ${p}`);
  out('Move the pins together on purpose (Studio: scripts/vendor-ccis.js; EMR: contracts/ and vendor/ccis/ together; Marketplace: CCIS_SHA in ci.yml).');
  return 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main();
