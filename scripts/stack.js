// Task U1.1: set up and start the local stack from four sibling checkouts. Synthetic data only. Not for clinical use.
//
//   node scripts/stack.js check              look only: Node, Docker, the four checkouts, the EMR .env. Changes nothing.
//   node scripts/stack.js setup [--no-start] install, start the database, migrate, create demo users, import the sample
//                                            package, then start the EMR (leave it running). Safe to run again.
//   node scripts/stack.js start              start the database (if needed) and the EMR again.
//   node scripts/stack.js stop               stop the database container. Data is kept.
//
//   options: --root <folder holding the checkouts>  --emr <dir>  --ccis <dir>  --marketplace <dir>
//            --bundle <package bundle file>  --reinstall (run npm ci even if node_modules exists)
//
// Exit 0 done, 1 a step or check failed (a plain sentence says what to do), 2 usage error.
// Decision D-U1: this lives in Studio `scripts/`, no fifth repo. The EMR keeps its own `.env`; this script creates it only when it is
// missing (with random demo secrets) and never edits an existing one. Passwords are never printed.
// The sample package is the EMR's Studio-built DM/CKD bundle until the real end-to-end script (U1.3) replaces it.
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { REPO_DIR_NAMES } from './check-pins.js';

export const BANNER = 'Prototype. Synthetic data only. Not for clinical use.';
export const MIN_NODE = 22;
export const SAMPLE_BUNDLE = 'test/fixtures/studio/dm-ckd-package-bundle.json';
export const MARKETPLACE_PAGES = 'https://avi33tbtt.github.io/Vibe-Rounds---Marketplace/';
export const DEMO_USERS = [['admin1', 'admin'], ['doctor1', 'doctor'], ['nurse1', 'nurse'], ['viewer1', 'viewer'], ['informatician1', 'clinical informatics reviewer'], ['informatician2', 'second clinical informatics reviewer']];
const PLACEHOLDER = new Set(['', 'change-me-please']);
const COMMANDS = ['check', 'setup', 'start', 'stop'];

// ---- pure ----

export function nodeOk(version, min = MIN_NODE) { return Number(String(version).replace(/^v/, '').split('.')[0]) >= min; }

export function parseEnv(text) {
  const out = {};
  for (const line of String(text).split(/\r?\n/)) {
    const m = /^\s*([A-Z][A-Z0-9_]*)\s*=\s*(.*?)\s*$/.exec(line);
    if (m) out[m[1]] = m[2].replace(/^(["'])(.*)\1$/, '$2');
  }
  return out;
}

// What an existing .env still lacks for a local run. Plain sentences, no values.
export function envProblems(env) {
  const p = [];
  if (PLACEHOLDER.has(env.SEED_PASSWORD || '')) p.push('SEED_PASSWORD is empty or still the example value. Set a password of your own; the demo users are created with it.');
  else if (env.SEED_PASSWORD.length < 8) p.push('SEED_PASSWORD is shorter than 8 characters.');
  if (!env.CONTEXT_REF_SECRET || env.CONTEXT_REF_SECRET.length < 32) p.push('CONTEXT_REF_SECRET is missing or shorter than 32 characters. The case export needs it.');
  if (!env.DATABASE_URL) p.push('DATABASE_URL is missing.');
  return p;
}

// Put KEY=value into the template: replace the first (possibly commented-out) KEY= line, or append one.
export function setEnvLine(text, key, value) {
  const lines = text.split('\n');
  const i = lines.findIndex((l) => new RegExp(`^\\s*#?\\s*${key}=`).test(l));
  if (i >= 0) lines[i] = `${key}=${value}`;
  else { if (lines[lines.length - 1] === '') lines.pop(); lines.push(`${key}=${value}`, ''); }
  return lines.join('\n');
}

export function makeEnvText(template, { seedPassword, contextSecret }) {
  return setEnvLine(setEnvLine(template, 'SEED_PASSWORD', seedPassword), 'CONTEXT_REF_SECRET', contextSecret);
}

const LETTERS = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function makeSecrets(bytes = randomBytes) {
  const pick = bytes(16);
  return { seedPassword: Array.from(pick, (b) => LETTERS[b % LETTERS.length]).join(''), contextSecret: Buffer.from(bytes(24)).toString('hex') };
}

export function parseArgs(argv) {
  const o = { command: null, start: true, reinstall: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (COMMANDS.includes(a) && !o.command) o.command = a;
    else if (a === '--no-start') o.start = false;
    else if (a === '--reinstall') o.reinstall = true;
    else if (['--root', '--emr', '--ccis', '--marketplace', '--bundle'].includes(a)) {
      if (i + 1 >= argv.length) throw new Error(`${a} needs a value`);
      o[a.slice(2)] = argv[++i];
    } else throw new Error(`unknown option or command: ${a}`);
  }
  if (!o.command) throw new Error(`say what to do: ${COMMANDS.join(', ')}`);
  return o;
}

export function urlLines({ env, dirs }) {
  const host = env.HOST || '127.0.0.1', port = env.PORT || '3000';
  const file = (d, f) => pathToFileURL(join(d, f)).href;
  return [
    `EMR (clinician app)   http://${host}:${port}`,
    `Studio (write)        ${file(dirs.studio, 'index.html')}   (open this file in a browser)`,
    `CCIS results (read)   ${file(dirs.ccis, 'index.html')}   (open this file in a browser)`,
    `Shared library        ${MARKETPLACE_PAGES}`,
    `Sign in to the EMR as: ${DEMO_USERS.map(([u]) => u).join(', ')}`,
    `The password is the SEED_PASSWORD line in ${join(dirs.emr, '.env')}`,
  ];
}

// Steps for setup, in order. Each: { name, cmd, args, cwd, hint, skip }.
export function setupSteps({ dirs, bundle, installed, reinstall }) {
  const npm = (cwd, args) => ({ cmd: 'npm', args, cwd });
  const install = (name, cwd) => ({ name: `Install ${name} packages`, ...npm(cwd, ['ci']), skip: installed[name] && !reinstall, hint: 'Check your internet connection, then run the same command again.' });
  return [
    install('EMR', dirs.emr),
    install('CCIS', dirs.ccis),
    dbStep(dirs.emr),
    { name: 'Create or update the database tables', ...npm(dirs.emr, ['run', 'migrate']), hint: 'The database did not accept the connection. Check DATABASE_URL in the EMR .env matches POSTGRES_USER, POSTGRES_PASSWORD and DB_PORT.' },
    { name: 'Create the demo users (skipped if they exist)', ...npm(dirs.emr, ['run', 'seed']), hint: 'Set SEED_PASSWORD in the EMR .env.' },
    { name: 'Import the sample package (DM/CKD, synthetic)', ...npm(dirs.emr, ['run', 'packages:seed', '--', '--bundle', bundle]), hint: 'Read the line above. Blockers are printed as codes; rebuild the bundle in Studio if a checksum is named.' },
  ];
}

export const dbStep = (emr) => ({ name: 'Start the database (Docker)', cmd: 'docker', args: ['compose', 'up', '-d', '--wait', 'db'], cwd: emr, hint: 'Docker could not start the database. Is Docker Desktop running? Is the port in DB_PORT free? Then run the same command again.' });

// ---- disk, processes ----

function defaultRun({ cmd, args, cwd, capture = false }) {
  const win = process.platform === 'win32' && cmd === 'npm';
  const r = spawnSync(win ? 'npm.cmd' : cmd, args, { cwd, stdio: capture ? ['ignore', 'pipe', 'pipe'] : 'inherit', encoding: 'utf8', shell: win });
  return { status: r.status === null ? 1 : r.status, stdout: r.stdout || '' };
}

// A checkout is the first folder name that holds one of its marker files (a downloaded zip has no .git; Marketplace has no package.json).
const MARKERS = { ccis: ['package.json'], emr: ['package.json'], marketplace: ['index.json', '.git'] };
export function locate(opts, studioDir, exists = existsSync) {
  const root = resolve(opts.root || join(studioDir, '..'));
  const find = (key, names) => { const n = names.find((x) => MARKERS[key].some((m) => exists(join(root, x, m)))); return n ? join(root, n) : null; };
  const pick = (key, names) => (opts[key] ? resolve(opts[key]) : find(key, names));
  return { studio: studioDir, ccis: pick('ccis', REPO_DIR_NAMES.ccis), emr: pick('emr', REPO_DIR_NAMES.emr), marketplace: pick('marketplace', REPO_DIR_NAMES.marketplace), root };
}

export function main(argv = process.argv.slice(2), io = {}) {
  const out = io.out || ((s) => process.stdout.write(`${s}\n`));
  const run = io.run || defaultRun, exists = io.exists || existsSync;
  const read = io.read || ((f) => readFileSync(f, 'utf8')), write = io.write || ((f, t) => writeFileSync(f, t, { mode: 0o600 }));
  const studioDir = io.studioDir || resolve(dirname(fileURLToPath(import.meta.url)), '..');
  let opts;
  try { opts = parseArgs(argv); } catch (e) { out(`stack: ${e.message}`); return 2; }
  out(BANNER);
  const dirs = locate(opts, studioDir, exists);
  const problems = [];
  const lines = [];
  const ok = (what) => lines.push(`  ok       ${what}`);
  const bad = (what, fix) => { lines.push(`  PROBLEM  ${what}`); problems.push(fix || what); };

  if (nodeOk(io.nodeVersion || process.versions.node)) ok(`Node ${io.nodeVersion || process.versions.node}`); else bad(`Node ${io.nodeVersion || process.versions.node} is too old`, `Install Node ${MIN_NODE} or newer.`);
  for (const [key, label] of [['emr', 'EMR'], ['ccis', 'CCIS'], ['marketplace', 'Marketplace']]) {
    if (dirs[key] && exists(join(dirs[key], key === 'marketplace' ? 'index.json' : 'package.json'))) ok(`${label} checkout found`);
    else bad(`${label} checkout not found`, `Put the ${label} repo next to Studio (folder ${REPO_DIR_NAMES[key][0]}) or pass --${key} <folder>. Searched in ${dirs.root}.`);
  }
  if (opts.command !== 'stop') {
    const d = run({ cmd: 'docker', args: ['compose', 'version'], capture: true }), i = d.status === 0 ? run({ cmd: 'docker', args: ['info'], capture: true }) : d;
    if (d.status !== 0) bad('Docker (with the compose command) not found', 'Install Docker Desktop, start it, then run this again.');
    else if (i.status !== 0) bad('Docker is installed but not running', 'Start Docker Desktop, wait until it says running, then run this again.');
    else ok('Docker is running');
  }
  let env = {};
  const envFile = dirs.emr ? join(dirs.emr, '.env') : null;
  if (envFile && exists(envFile)) {
    env = parseEnv(read(envFile));
    const p = envProblems(env);
    if (p.length) for (const x of p) bad(`EMR .env: ${x}`, `Open ${envFile} and fix: ${x}`); else ok('EMR .env is complete');
  } else if (envFile) {
    lines.push(opts.command === 'setup' ? '  will do  create the EMR .env with random demo secrets' : '  PROBLEM  EMR .env does not exist yet (setup will create it)');
    if (opts.command !== 'setup') problems.push('Run "node scripts/stack.js setup" to create the EMR .env.');
  }
  const bundle = opts.bundle ? resolve(opts.bundle) : dirs.emr && join(dirs.emr, SAMPLE_BUNDLE);
  if (opts.command === 'setup' && bundle && !exists(bundle)) bad('Sample package bundle not found', `Pass --bundle <file> or update the EMR checkout (expected ${bundle}).`);

  if (opts.command === 'stop') {
    if (!dirs.emr) { out('stack: EMR checkout not found.'); return 1; }
    return run({ cmd: 'docker', args: ['compose', 'stop', 'db'], cwd: dirs.emr }).status === 0 ? (out('Database stopped. Data is kept.'), 0) : 1;
  }
  out('Checks:'); lines.forEach(out);
  if (opts.command === 'check') { out(problems.length ? `\n${problems.length} thing(s) to fix:\n- ${problems.join('\n- ')}` : '\nAll checks pass.'); return problems.length ? 1 : 0; }
  if (problems.length) { out(`\nStopped. Nothing was changed. To fix:\n- ${problems.join('\n- ')}`); return 1; }

  if (opts.command === 'setup' && !exists(envFile)) {
    write(envFile, makeEnvText(read(join(dirs.emr, 'env.txt')), makeSecrets(io.randomBytes)));
    out(`Created ${envFile} with random demo secrets (letters and digits only). Keep it private.`);
    env = parseEnv(read(envFile));
  }
  const steps = opts.command === 'setup'
    ? setupSteps({ dirs, bundle, reinstall: opts.reinstall, installed: { EMR: exists(join(dirs.emr, 'node_modules')), CCIS: exists(join(dirs.ccis, 'node_modules')) } })
    : [dbStep(dirs.emr)];
  let n = 0;
  for (const s of steps) {
    n += 1;
    if (s.skip) { out(`\n[${n}/${steps.length}] ${s.name}: already done (use --reinstall to repeat)`); continue; }
    out(`\n[${n}/${steps.length}] ${s.name}`);
    if (run(s).status !== 0) { out(`\nThis step failed: ${s.name}.\n${s.hint}\nNothing later was run. It is safe to run the same command again.`); return 1; }
  }
  out('\nReady.'); urlLines({ env, dirs }).forEach(out);
  if (opts.command === 'setup' && !opts.start) { out('\nNot started (--no-start). Start it with: node scripts/stack.js start'); return 0; }
  out('\nStarting the EMR. Press Ctrl+C to stop it. The database keeps running; "node scripts/stack.js stop" stops it.\n');
  return run({ cmd: 'node', args: ['--env-file=.env', 'server.js'], cwd: dirs.emr }).status === 0 ? 0 : 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exit(main());
