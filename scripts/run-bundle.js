// Row G2: run the files the Studio downloads through the real CCIS command line, no EMR, and check the run record.
// Prototype. Synthetic data only. Not for clinical use.
//
//   node scripts/run-bundle.js --ccis <CCIS checkout> --downloads <folder> [--base <market folder>]
//
// Exit 0 pass, 1 fail, 2 usage. Prints step names and one reason, never a temp path, a value or the time.
// The envelope and the expected file are CCIS fixtures (hand-written, ED-150). No network, no clock, no randomness.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, writeFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { indexText } from '../vendor/ccis/ccis-market.js';
import { SHARE_FILE_NAME, parseShare } from '../src/publish-share.js';

export const PACKAGE_FILE = 'ccis-package-bundle.json';
const ARTEFACT = /^artefacts__([a-z0-9][a-z0-9.-]*)__([0-9][0-9A-Za-z.+-]*)\.json$/;
const PATHWAY = 'dm-ckd';

// Download names as the browser saved them -> repo-relative paths (docs/PUBLISH-TO-MARKETPLACE.md). Unknown names are refused by name.
export function unpackDownloads(files) {
  const out = {};
  for (const [name, text] of Object.entries(files)) {
    if (name === PACKAGE_FILE) continue; // EMR only
    const m = ARTEFACT.exec(name);
    if (name === SHARE_FILE_NAME) {   // U1.2: the one-file download holds the whole folder
      const s = parseShare(text);
      if (!s.ok) throw new Error(`G2-SHARE ${s.id}`);
      for (const [p, t] of Object.entries(s.files)) { if (p in out && out[p] !== t) throw new Error(`G2-DIFF ${p}`); out[p] = t; }
    } else if (name === 'index.json') { if ('index.json' in out && out[name] !== text) throw new Error('G2-DIFF index.json'); out[name] = text; }
    else if (m) { const p = `artefacts/${m[1]}/${m[2]}.json`; if (p in out && out[p] !== text) throw new Error(`G2-DIFF ${p}`); out[p] = text; }
    else throw new Error(`G2-NAME ${name}`);
  }
  return out;
}

const entriesOf = (text) => JSON.parse(text).entries;

// Union of two { path: text } maps. The same path must hold the same bytes. The two indexes are merged entry by entry, by path.
export function mergeFolders(base, extra) {
  const out = { ...base };
  for (const [path, text] of Object.entries(extra)) {
    if (path === 'index.json') continue;
    if (path in out && out[path] !== text) throw new Error(`G2-DIFF ${path}`);
    out[path] = text;
  }
  if ('index.json' in base || 'index.json' in extra) {
    const byPath = new Map();
    for (const text of [base['index.json'], extra['index.json']].filter((t) => typeof t === 'string')) {
      for (const e of entriesOf(text)) {
        if (byPath.has(e.path) && !isDeepStrictEqual(byPath.get(e.path), e)) throw new Error(`G2-DIFF ${e.path}`);
        byPath.set(e.path, e);
      }
    }
    out['index.json'] = indexText({ index: { entries: [...byPath.values()] } });
  }
  return out;
}

// The accept.js rule for ecosystem rows: match outputId (and analytic), then label, state or value.amount. -> differing outputIds.
export function compareResults(record, expected) {
  if (!record || record.status !== 'completed') throw new Error('G2-RECORD the record is not completed');
  const differing = [];
  for (const w of expected.results) {
    const hit = (record.results || []).find((r) => r.outputId === w.outputId && (w.analytic === undefined || r['x-analytic'] === w.analytic));
    const same = hit && (w.label !== undefined ? hit.value?.label === w.label : w.state !== undefined ? hit.state === w.state : hit.value?.amount === w.value);
    if (!same) differing.push(w.outputId);
  }
  return differing;
}

const readTree = (dir, rel = '') => {
  const out = {};
  for (const n of readdirSync(join(dir, rel)).sort()) {
    const r = rel ? `${rel}/${n}` : n;
    if (statSync(join(dir, r)).isDirectory()) Object.assign(out, readTree(dir, r));
    else out[r] = readFileSync(join(dir, r), 'utf8');
  }
  return out;
};

// One child process with fixed arguments (no shell). A failure names the exit code and a refusal id like M-010, never a path.
function child(root, args) {
  const r = spawnSync(process.execPath, [join(root, 'ccis-cli.js'), ...args], { cwd: root, encoding: 'utf8' });
  if (r.status !== 0) {
    const refusal = /\b[A-Z]-\d{3}\b/.exec(`${r.stdout}${r.stderr}`);
    throw new Error(`exit ${r.status}${refusal ? ` (${refusal[0]})` : ''}`);
  }
  return r.stdout;
}

export function main(argv, log = console.log) {
  const arg = (k) => (argv.indexOf(k) >= 0 ? argv[argv.indexOf(k) + 1] : undefined);
  if (!arg('--ccis') || !arg('--downloads')) { log('FAIL usage: --ccis <checkout> --downloads <folder> [--base <market folder>]'); return 2; }
  const root = resolve(arg('--ccis'));
  const fx = join(root, 'ccis/fixtures/ecosystem/dm-ckd-acceptance');
  const tmp = mkdtempSync(join(tmpdir(), 'studio-g2-'));
  const market = join(tmp, 'market');
  const out = join(tmp, 'record.json');
  const names = ['unpack', 'merge', 'import', 'compat', 'run', 'show', 'compare'];
  let done = 0;
  try {
    const want = JSON.parse(readFileSync(join(fx, 'case.expected.json'), 'utf8'));
    const envelope = join(fx, 'case.envelope.json');
    let files = {};
    const steps = [
      () => { files = unpackDownloads(readTree(resolve(arg('--downloads')))); },
      () => {
        files = mergeFolders(arg('--base') ? readTree(resolve(arg('--base'))) : {}, files);
        for (const [p, t] of Object.entries(files)) { mkdirSync(dirname(join(market, p)), { recursive: true }); writeFileSync(join(market, p), t); }
      },
      () => { child(root, ['import', '--envelope', envelope, '--market', market, '--json']); },
      () => { if (!child(root, ['compat', '--envelope', envelope, '--market', market, '--pathway', PATHWAY]).includes(PATHWAY)) throw new Error('the pathway is not listed'); },
      () => {
        writeFileSync(join(tmp, 'params.json'), JSON.stringify(want.parameters));
        child(root, ['run', '--market', market, '--pathway', PATHWAY, '--envelope', envelope, '--out', out, '--at', want.evaluationTime, '--params', join(tmp, 'params.json')]);
      },
      () => { if (!/^verified: yes/m.test(child(root, ['show', out]))) throw new Error('the record is not shown as verified'); },
      () => {
        const bad = compareResults(JSON.parse(readFileSync(out, 'utf8')), want);
        if (bad.length) throw new Error(`differs from the hand-calculated result: ${bad.join(', ')}`);
      },
    ];
    for (const step of steps) { step(); log(`ok  ${names[done]}`); done += 1; }
  } catch (e) {
    log(`FAIL ${names[done]}: ${e.code ? `file error ${e.code}` : e.message}`);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
  log(`RUN-BUNDLE: ${done === names.length ? 'PASS' : 'FAIL'} (${done}/${names.length})`);
  return done === names.length ? 0 : 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main(process.argv.slice(2));
