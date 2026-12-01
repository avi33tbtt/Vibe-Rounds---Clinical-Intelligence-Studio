// Task U1.3: one scripted run of the whole path, on a running stack. Synthetic data only. Not for clinical use.
//
//   node scripts/e2e.js [--root <folder holding the checkouts>] [--emr <dir>] [--ccis <dir>] [--marketplace <dir>]
//                       [--pathway dm-ckd] [--base <EMR url>] [--out <folder for the files it writes>]
//
// Needs the EMR running (`node scripts/stack.js setup`, or `start`), with the demo users and SEED_PASSWORD in the EMR .env.
// Steps (each prints `ok  <name>` or `FAIL <name>: <reason>`; the first failure stops the run):
//   check    the EMR answers, the four checkouts are there, the demo users can sign in
//   build    the Studio flow, from code: share file for the Marketplace, package file for the EMR
//   market   Marketplace `merge-market --from-file` into a scratch market, then the Marketplace check on it
//   import   EMR import routes: stage, accept, review, publish every set and pathway (the EMR `seedPackages`)
//   case     a synthetic patient, a case, the dm-ckd pathway applied, eight values recorded
//   export   the real context envelope from the EMR (bytes unchanged)
//   run      the real CCIS command line on that envelope, against the scratch market
//   record   the run record goes back into the EMR; again is "already imported"; read back equal
//   acknowledge  the clinician acknowledges the run through the real route (task U1.4)
//   panel    what the EMR "CCIS insights" panel reads: package, status, every result is one the panel can show
//   compare  15 of 15 results equal the hand-calculated file (CCIS dm-ckd-acceptance)
//   e14      real export vs the hand-written E14 envelope: written to E14-COMPARISON.md
// Exit 0 pass, 1 a step failed, 2 usage. Passwords are never printed. The EMR and Marketplace code is not copied: it is loaded from the checkouts.
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { locate, parseEnv, BANNER } from './stack.js';
import { compareResults } from './run-bundle.js';
import { buildStudioFiles, sha256 } from './e2e-build.js';
import { e14Differences, e14Report } from './e2e-e14.js';
import { panelProblems } from './e2e-panel.js';

export const PATHWAYS = ['dm-ckd'];   // the pathways this script can run end to end (the snake demo runs with `npm run demo:run` in the EMR)
export const PATHWAY = 'dm-ckd';
export const PATIENT = { name: 'E2E, Synthetic Person', mrn: 'E2E-0001', dob: '1980-01-01', sex: 'F' };
// Same values as the EMR test (G3c1b); they give the 15 hand-calculated results. [set slug, field, value, effective time]
const V = '2026-03-10T09:00:00Z', G = '2026-03-05T08:00:00Z', K = '2026-03-01T12:00:00Z';
export const VALUES = [['core-vitals', 'hr', 78, V], ['core-vitals', 'bp_sys', 128, V], ['core-vitals', 'bp_dia', 82, V], ['dm-glycaemic-monitoring', 'glu', 140, G],
  ['dm-glycaemic-monitoring', 'hba1c', 7.1, '2026-01-10T12:00:00Z'], ['dm-glycaemic-monitoring', 'hba1c', 6.8, '2026-02-20T12:00:00Z'], ['ckd-kidney-function', 'egfr', 55, K], ['ckd-kidney-function', 'creat', 1.4, K]];
export const STEP_NAMES = ['check', 'build', 'market', 'import', 'case', 'export', 'run', 'record', 'acknowledge', 'panel', 'compare', 'e14'];

export function parseArgs(argv) {
  const o = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!['--root', '--emr', '--ccis', '--marketplace', '--base', '--out', '--pathway'].includes(a)) throw new Error(`unknown option: ${a}`);
    if (i + 1 >= argv.length) throw new Error(`${a} needs a value`);
    o[a.slice(2)] = argv[++i];
  }
  return o;
}

const must = (r, ok, what) => { if (!ok.includes(r.status)) throw new Error(`${what} failed (${r.status}${r.body && (r.body.error || r.body.message) ? `: ${r.body.error || r.body.message}` : ''})`); return r.body; };
const child = (cmd, args, cwd) => {
  const r = spawnSync(cmd, args, { cwd, encoding: 'utf8', shell: false });
  if (r.status !== 0) throw new Error(`exit ${r.status}${(r.stderr || r.stdout).trim() ? `: ${(r.stderr || r.stdout).trim().split('\n').slice(0, 3).join(' | ').slice(0, 240)}` : ''}`);
  return r.stdout;
};

export async function main(argv = process.argv.slice(2), io = {}) {
  const out = io.out || ((s) => process.stdout.write(`${s}\n`));
  let opts;
  try { opts = parseArgs(argv); } catch (e) { out(`e2e: ${e.message}`); return 2; }
  if (opts.pathway !== undefined && !PATHWAYS.includes(opts.pathway)) { out(`e2e: pathway "${String(opts.pathway).slice(0, 40).replace(/[^\w.-]/g, '?')}" is not supported here. Supported: ${PATHWAYS.join(', ')}. (The snake demo runs with "npm run demo:run" in the EMR.)`); return 2; }
  out(BANNER);
  const studioDir = io.studioDir || resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const dirs = locate(opts, studioDir);
  const ctx = { dirs, pathway: opts.pathway || PATHWAY, base: opts.base || null, outDir: opts.out ? resolve(opts.out) : null, facts: [] };
  let done = 0;
  const steps = { check, build, market, import: importStep, case: caseStep, export: exportStep, run, record, acknowledge, panel, compare, e14 };
  for (const name of STEP_NAMES) {
    try {
      ctx.fact = '';
      await steps[name](ctx);
      out(`ok  ${name.padEnd(8)} ${ctx.fact}`.trimEnd());
      done += 1;
    } catch (e) {
      out(`FAIL ${name}: ${e.code && /^E[A-Z]+$/.test(String(e.code)) ? `file error ${e.code}` : e.message}`);
      break;
    }
  }
  out(`E2E: ${done === STEP_NAMES.length ? 'PASS' : 'FAIL'} (${done}/${STEP_NAMES.length})`);
  if (done === STEP_NAMES.length) {
    out(`Files written to ${ctx.outDir}`);
    out(`See it in the EMR: sign in as doctor1, open the patient "${PATIENT.name}" (MRN ${PATIENT.mrn}), case ${ctx.caseId}, panel "CCIS insights".`);
  }
  return done === STEP_NAMES.length ? 0 : 1;
}

async function check(c) {
  const { dirs } = c;
  for (const [key, label, marker] of [['emr', 'EMR', 'scripts/seed-packages.js'], ['ccis', 'CCIS', 'ccis-cli.js'], ['marketplace', 'Marketplace', 'scripts/merge-market.js']]) {
    if (!dirs[key] || !existsSync(join(dirs[key], marker))) throw new Error(`${label} checkout not found. Put it next to Studio or pass --${key} <folder>.`);
  }
  if (!existsSync(join(dirs.ccis, 'node_modules')) || !existsSync(join(dirs.emr, 'node_modules'))) throw new Error('Packages are not installed. Run "node scripts/stack.js setup" first.');
  const envFile = join(dirs.emr, '.env');
  if (!existsSync(envFile)) throw new Error('EMR .env not found. Run "node scripts/stack.js setup" first.');
  const env = parseEnv(readFileSync(envFile, 'utf8'));
  if (!env.SEED_PASSWORD) throw new Error('SEED_PASSWORD is missing in the EMR .env.');
  c.password = env.SEED_PASSWORD;
  c.base = c.base || `http://${env.HOST || '127.0.0.1'}:${env.PORT || '3000'}`;
  try { const r = await fetch(`${c.base}/`); if (!r.ok) throw new Error(String(r.status)); } catch { throw new Error(`The EMR does not answer at ${c.base}. Start it with "node scripts/stack.js start" (or "setup" the first time).`); }
  c.emr = createRequire(join(dirs.emr, 'scripts', 'x.js'));
  const { client } = c.emr('./seed-demo');
  c.users = {};
  for (const u of ['doctor1', 'admin1', 'informatician1', 'informatician2']) {
    c.users[u] = client(c.base);
    const r = await c.users[u].post('/api/login', { username: u, password: c.password });
    if (r.status !== 200) throw new Error(`Cannot sign in as ${u}. Run "npm run seed" in the EMR, and check SEED_PASSWORD matches.`);
  }
  c.outDir = c.outDir || mkdtempSync(join(tmpdir(), 'vibe-e2e-'));
  mkdirSync(c.outDir, { recursive: true });
  c.fact = 'EMR answering, 3 checkouts found, 4 demo users signed in';
}

async function build(c) {
  c.built = buildStudioFiles({ ccisDir: c.dirs.ccis });
  c.shareFile = join(c.outDir, 'studio-market-files.json'); c.packageFile = join(c.outDir, 'ccis-package-bundle.json');
  writeFileSync(c.shareFile, c.built.shareText); writeFileSync(c.packageFile, c.built.packageText);
  const fixture = join(c.dirs.emr, 'test/fixtures/studio/dm-ckd-package-bundle.json');
  const same = existsSync(fixture) && readFileSync(fixture, 'utf8') === c.built.packageText;
  c.fact = `${c.built.counts.published} items for the Marketplace, ${c.built.counts.packaged} in the EMR package (${same ? 'identical to' : 'differs from'} the EMR test fixture, sha256 ${sha256(c.built.packageText).slice(0, 12)})`;
}

async function market(c) {
  const eco = join(c.dirs.ccis, 'market-ecosystem'), root = join(c.outDir, 'market');
  const { indexText } = await import(pathToFileURL(join(c.dirs.ccis, 'ccis-market.js')).href);
  rmSync(root, { recursive: true, force: true });   // the scratch market is ours and starts empty every run, so a repeat run in the same --out folder works
  mkdirSync(root, { recursive: true });
  const files = {};
  for (const e of c.built.catalogueEntries) { const t = readFileSync(join(eco, e.path), 'utf8'); files[e.path] = t; mkdirSync(dirname(join(root, e.path)), { recursive: true }); writeFileSync(join(root, e.path), t); }
  writeFileSync(join(root, 'index.json'), indexText({ index: { entries: c.built.catalogueEntries } }));
  const merged = child(process.execPath, [join(c.dirs.marketplace, 'scripts/merge-market.js'), '--ccis', c.dirs.ccis, '--from-file', c.shareFile, '--into', root], c.dirs.marketplace).trim();
  const { checkMarket, readFiles } = await import(pathToFileURL(join(c.dirs.marketplace, 'scripts/check-market.js')).href);
  const findings = await checkMarket({ root, ccis: c.dirs.ccis, files: readFiles(root), indexText: readFileSync(join(root, 'index.json'), 'utf8') });
  if (findings.length) throw new Error(`market check failed: ${findings.slice(0, 3).map((f) => `${f.id} ${f.path}`).join(', ')}`);
  c.market = root;
  c.fact = `${merged}; market check passed (${Object.keys(readFiles(root)).length} files)`;
}

async function importStep(c) {
  const { seedPackages } = c.emr('./seed-packages');
  const r = await seedPackages({ base: c.base, password: c.password, bundle: JSON.parse(c.built.packageText) });
  if (r.skipped.length) throw new Error(`the EMR skipped ${r.skipped.map((s) => `${s.kind} ${s.slug} [${s.codes.join(',')}]`).join('; ')}`);
  if (r.pathways < 3) throw new Error(`expected 3 pathways published, got ${r.pathways}`);
  c.fact = `${r.sets} sets and ${r.pathways} pathways published through the real import and review routes`;
}

async function caseStep(c) {
  const D = c.users.doctor1;
  let pat = must(await D.get(`/api/patients?archived=1&q=${encodeURIComponent(PATIENT.mrn)}`), [200], 'search patient').patients.find((p) => p.mrn === PATIENT.mrn);
  if (!pat) pat = must(await D.post('/api/patients', PATIENT), [201], 'register patient').patient;
  const pw = must(await D.get('/api/pathways'), [200], 'list pathways').pathways.find((p) => p.slug === c.pathway);
  if (!pw || !pw.published_version) throw new Error(`pathway ${c.pathway} is not published in the EMR`);
  const cs = must(await D.post(`/api/patients/${pat.id}/cases`, { title: 'E2E case (synthetic)' }), [201], 'create case').case;
  const applied = must(await D.post(`/api/cases/${cs.id}/applied-pathways`, { pathwayId: pw.id, version: pw.published_version }), [201], 'apply pathway');
  const sets = Object.fromEntries(applied.appliedSets.map((s) => [s.slug, s.id]));
  const obs = VALUES.map(([slug, fieldKey, value, effectiveAt]) => { if (!sets[slug]) throw new Error(`set ${slug} was not applied`); return { appliedSetId: sets[slug], fieldKey, value, effectiveAt, sourceType: 'clinician' }; });
  must(await D.post(`/api/cases/${cs.id}/observations`, { observations: obs }), [201], 'record values');
  c.caseId = cs.id;
  c.fact = `case ${cs.id}: ${Object.keys(sets).length} sets applied from ${c.pathway} v${pw.published_version}, ${obs.length} values recorded`;
}

async function exportStep(c) {
  const { exportEnvelope } = c.emr('./demo-bridge');
  c.exp = await exportEnvelope({ base: c.base, username: 'doctor1', password: c.password, caseId: c.caseId, outDir: c.outDir });
  c.fact = `${c.exp.bytes} bytes, sha256 ${c.exp.sha256.slice(0, 12)}`;
}

async function run(c) {
  const { runStudioCcis } = c.emr('./studio-ccis-run');
  c.want = JSON.parse(readFileSync(join(c.dirs.ccis, 'ccis/fixtures/ecosystem/dm-ckd-acceptance/case.expected.json'), 'utf8'));
  const paramsFile = join(c.outDir, 'params.json'); writeFileSync(paramsFile, JSON.stringify(c.want.parameters));
  c.ran = await runStudioCcis({ envelopeFile: c.exp.path, bundleFile: c.packageFile, ccisPath: c.dirs.ccis, outDir: join(c.outDir, 'run'), at: c.want.evaluationTime, paramsFile, market: c.market, pathway: c.pathway });
  if (c.ran.status !== 'completed') throw new Error(`the record status is ${c.ran.status}`);
  c.fact = `status ${c.ran.status}, ${c.ran.record.results.length} results, scratch market`;
}

async function record(c) {
  const { importRun } = c.emr('./demo-bridge');
  const a = { base: c.base, username: 'doctor1', password: c.password, caseId: c.caseId, recordPath: c.ran.recordPath };
  const one = await importRun(a), two = await importRun(a);
  if (one.httpStatus !== 201 || one.alreadyImported) throw new Error(`first import gave ${one.httpStatus}${one.alreadyImported ? ' (already imported)' : ''}`);
  if (!two.alreadyImported) throw new Error('a second import of the same record was not "already imported"');
  const list = must(await c.users.doctor1.get(`/api/cases/${c.caseId}/ccis-runs`), [200], 'read runs').runs;
  if (list.length !== 1 || !isDeepStrictEqual(list[0].run_record, JSON.parse(readFileSync(c.ran.recordPath, 'utf8')))) throw new Error('the stored run record differs from the file');
  c.fact = `run ${one.runId} stored (201), again is "already imported", read back equal (the database may reorder keys; the content is equal)`;
}

async function acknowledge(c) {
  const runId = (must(await c.users.doctor1.get(`/api/cases/${c.caseId}/ccis-runs`), [200], 'read runs').runs[0] || {}).id;
  if (!runId) throw new Error('the run is not listed for the case');
  const ack = must(await c.users.doctor1.post(`/api/ccis-runs/${runId}/ack`, { note: 'E2E: seen (synthetic)' }), [201], 'acknowledge');
  if (!ack.ack || ack.ack.acknowledged_by !== 'doctor1') throw new Error('the acknowledgement is not by doctor1');
  c.runId = runId;
  c.fact = `run ${runId} acknowledged by doctor1`;
}

async function panel(c) {
  const run = must(await c.users.doctor1.get(`/api/cases/${c.caseId}/ccis-runs`), [200], 'read runs').runs.find((r) => r.id === c.runId);
  if (!run) throw new Error('the run is not listed for the case');
  if (run.run_record.package.id !== c.pathway) throw new Error(`the panel would show package ${String(run.run_record.package.id).slice(0, 40)}, not ${c.pathway}`);
  if (run.run_record.status !== 'completed') throw new Error(`the panel would show status ${run.run_record.status}`);
  if (!Array.isArray(run.acks) || run.acks.length !== 1) throw new Error('the panel would not show one acknowledgement');
  const wordsFile = join(c.dirs.emr, 'shared', 'ccis-status-words.json');   // U1.6: the EMR panel's own word list
  const statuses = existsSync(wordsFile) ? JSON.parse(readFileSync(wordsFile, 'utf8')).statuses : [];
  const bad = panelProblems(run.run_record, statuses);
  if (bad.length) throw new Error(`the panel cannot show: ${bad.slice(0, 5).map((p) => `${p.code} ${p.outputId}`.trim()).join(', ')}`);
  c.fact = `${c.pathway} v${run.run_record.package.version}, completed, ${run.run_record.results.length} results all shown, 1 acknowledgement`;
}

async function compare(c) {
  const bad = compareResults(c.ran.record, c.want);
  if (bad.length) throw new Error(`differs from the hand-calculated result: ${bad.join(', ')}`);
  c.fact = `${c.want.results.length} of ${c.want.results.length} results equal the hand-calculated file`;
}

async function e14(c) {
  const hand = JSON.parse(readFileSync(join(c.dirs.ccis, 'ccis/fixtures/ecosystem/dm-ckd-acceptance/case.envelope.json'), 'utf8'));
  const diff = e14Differences(JSON.parse(readFileSync(c.ran.mappedFile, 'utf8')), hand);
  const file = join(c.outDir, 'E14-COMPARISON.md');
  writeFileSync(file, e14Report(diff));
  if (diff.problems.length) throw new Error(`the real export disagrees with the hand-written E14 envelope (${diff.problems.join(', ')}); see E14-COMPARISON.md in the output folder`);
  c.fact = `${diff.count} observations equal on concept, kind, value, unit and instant; differing members: ${diff.members.join(', ')}`;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().then((code) => process.exit(code));
