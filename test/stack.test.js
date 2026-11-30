// Task U1.1: the local stack script. Processes are faked; nothing is installed or started. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  nodeOk, parseEnv, envProblems, setEnvLine, makeEnvText, makeSecrets, parseArgs, urlLines, setupSteps, main, DEMO_USERS, MARKETPLACE_PAGES,
} from '../scripts/stack.js';

const TEMPLATE = '# demo\nPOSTGRES_USER=emr\nDATABASE_URL=postgres://emr:emr@localhost:5432/emr\nSEED_PASSWORD=change-me-please\nPORT=3000\n# CONTEXT_REF_SECRET=\n';
const GOOD_ENV = 'DATABASE_URL=postgres://x\nSEED_PASSWORD=GoodPassw0rd\nCONTEXT_REF_SECRET=' + 'a'.repeat(40) + '\nPORT=3100\n';

function world({ env = null, nodeModules = false, docker = true } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'stack-'));
  const studio = join(root, 'Studio'), emr = join(root, 'EMR-Enhancer-App'), ccis = join(root, 'CCIS'), mk = join(root, 'Marketplace');
  for (const d of [studio, emr, ccis, mk]) mkdirSync(d, { recursive: true });
  writeFileSync(join(emr, 'package.json'), '{}'); writeFileSync(join(emr, 'env.txt'), TEMPLATE);
  mkdirSync(join(emr, 'test/fixtures/studio'), { recursive: true }); writeFileSync(join(emr, 'test/fixtures/studio/dm-ckd-package-bundle.json'), '{}');
  writeFileSync(join(ccis, 'package.json'), '{}'); writeFileSync(join(mk, 'index.json'), '{}');
  if (env !== null) writeFileSync(join(emr, '.env'), env);
  if (nodeModules) { mkdirSync(join(emr, 'node_modules')); mkdirSync(join(ccis, 'node_modules')); }
  const calls = [], lines = [];
  const io = {
    studioDir: studio, nodeVersion: '22.1.0', out: (s) => lines.push(s), randomBytes: (n) => Buffer.alloc(n, 7),
    run: (c) => { calls.push(`${c.cmd} ${c.args.join(' ')}`); if (c.args[0] === 'compose' && c.args[1] === 'version' && !docker) return { status: 1 }; return { status: c.fail && c.fail(c) ? 1 : 0 }; },
  };
  return { root, studio, emr, ccis, io, calls, lines, text: () => lines.join('\n'), clean: () => rmSync(root, { recursive: true, force: true }) };
}

test('1 nodeOk compares the major version', () => {
  assert.equal(nodeOk('22.0.0'), true); assert.equal(nodeOk('v24.1.2'), true); assert.equal(nodeOk('20.19.0'), false);
});

test('2 parseEnv reads KEY=value lines, skips comments, strips quotes', () => {
  assert.deepEqual(parseEnv('# c\nA=1\n  B = "two" \n#C=3\nbad line\n'), { A: '1', B: 'two' });
});

test('3 envProblems names what is missing, never a value', () => {
  assert.equal(envProblems(parseEnv(GOOD_ENV)).length, 0);
  const p = envProblems({ SEED_PASSWORD: 'change-me-please', CONTEXT_REF_SECRET: 'zzqq' });
  assert.equal(p.length, 3);
  assert.ok(p.every((s) => !s.includes('zzqq')));
  assert.equal(envProblems({ SEED_PASSWORD: 'abc', CONTEXT_REF_SECRET: 'a'.repeat(32), DATABASE_URL: 'x' }).length, 1);
});

test('4 setEnvLine and makeEnvText replace, uncomment or append, and keep other lines', () => {
  assert.equal(setEnvLine('A=1\n', 'B', '2'), 'A=1\nB=2\n');
  const t = makeEnvText(TEMPLATE, { seedPassword: 'Pw123456', contextSecret: 'f'.repeat(48) });
  const e = parseEnv(t);
  assert.equal(e.SEED_PASSWORD, 'Pw123456'); assert.equal(e.CONTEXT_REF_SECRET, 'f'.repeat(48)); assert.equal(e.POSTGRES_USER, 'emr');
  assert.ok(t.startsWith('# demo\n')); assert.equal(envProblems(e).length, 0);
});

test('5 makeSecrets: password is letters and digits, secret is 48 hex characters', () => {
  const s = makeSecrets((n) => Buffer.from(Array.from({ length: n }, (_, i) => i * 17 + 3)));
  assert.match(s.seedPassword, /^[A-Za-z0-9]{16}$/); assert.match(s.contextSecret, /^[0-9a-f]{48}$/);
  assert.notEqual(makeSecrets().seedPassword, makeSecrets().seedPassword);
});

test('6 parseArgs: one command, known options, refuses the rest', () => {
  assert.deepEqual(parseArgs(['setup', '--no-start', '--emr', 'x']), { command: 'setup', start: false, reinstall: false, emr: 'x' });
  assert.throws(() => parseArgs([]), /say what to do/); assert.throws(() => parseArgs(['setup', '--wat']), /unknown/); assert.throws(() => parseArgs(['setup', '--emr']), /needs a value/);
});

test('7 setup on a fresh machine: .env is made, steps run in order, the EMR starts, no password is printed', () => {
  const w = world();
  assert.equal(main(['setup'], w.io), 0);
  const env = parseEnv(readFileSync(join(w.emr, '.env'), 'utf8'));
  assert.equal(envProblems(env).length, 0);
  assert.deepEqual(w.calls, [
    'docker compose version', 'docker info', 'npm ci', 'npm ci', 'docker compose up -d --wait db', 'npm run migrate', 'npm run seed',
    `npm run packages:seed -- --bundle ${join(w.emr, 'test/fixtures/studio/dm-ckd-package-bundle.json')}`, 'node --env-file=.env server.js',
  ]);
  assert.ok(!w.text().includes(env.SEED_PASSWORD) && !w.text().includes(env.CONTEXT_REF_SECRET));
  assert.match(w.text(), /Synthetic data only/); assert.match(w.text(), /http:\/\/127\.0\.0\.1:3000/);
  w.clean();
});

test('8 an existing .env is never edited; a bad one stops the run before anything changes', () => {
  const w = world({ env: 'SEED_PASSWORD=change-me-please\n' });
  assert.equal(main(['setup'], w.io), 1);
  assert.equal(readFileSync(join(w.emr, '.env'), 'utf8'), 'SEED_PASSWORD=change-me-please\n');
  assert.ok(!w.calls.some((c) => c.startsWith('npm')));
  assert.match(w.text(), /Nothing was changed/);
  w.clean();
});

test('9 a good .env is kept as it is; node_modules present skips install unless --reinstall', () => {
  const w = world({ env: GOOD_ENV, nodeModules: true });
  assert.equal(main(['setup', '--no-start'], w.io), 0);
  assert.equal(readFileSync(join(w.emr, '.env'), 'utf8'), GOOD_ENV);
  assert.ok(!w.calls.includes('npm ci')); assert.match(w.text(), /already done/); assert.match(w.text(), /Not started/);
  assert.ok(!w.calls.some((c) => c.startsWith('node ')));
  assert.match(w.text(), /http:\/\/127\.0\.0\.1:3100/);
  w.calls.length = 0; assert.equal(main(['setup', '--no-start', '--reinstall'], w.io), 0); assert.equal(w.calls.filter((c) => c === 'npm ci').length, 2);
  w.clean();
});

test('10 a failing step stops the run, says what to do, and runs nothing later', () => {
  const w = world({ env: GOOD_ENV, nodeModules: true });
  const run = w.io.run; w.io.run = (c) => (c.args.join(' ') === 'run migrate' ? (w.calls.push('npm run migrate'), { status: 1 }) : run(c));
  assert.equal(main(['setup'], w.io), 1);
  assert.match(w.text(), /This step failed: Create or update the database tables/); assert.match(w.text(), /DATABASE_URL/);
  assert.ok(!w.calls.some((c) => c.includes('seed') || c.startsWith('node ')));
  w.clean();
});

test('11 no Docker: plain sentence, nothing installed; check changes nothing', () => {
  const w = world({ docker: false });
  assert.equal(main(['setup'], w.io), 1);
  assert.match(w.text(), /Install Docker Desktop/); assert.ok(!existsSync(join(w.emr, '.env'))); assert.ok(!w.calls.some((c) => c.startsWith('npm')));
  w.lines.length = 0; w.calls.length = 0;
  assert.equal(main(['check'], w.io), 1); assert.ok(!existsSync(join(w.emr, '.env'))); assert.ok(w.calls.every((c) => c.startsWith('docker')));
  w.clean();
});

test('12 missing checkout, old Node and a missing bundle are named', () => {
  const w = world({ env: GOOD_ENV });
  rmSync(w.ccis, { recursive: true }); w.io.nodeVersion = '20.1.0';
  assert.equal(main(['setup', '--bundle', join(w.root, 'nope.json')], w.io), 1);
  assert.match(w.text(), /Install Node 22/); assert.match(w.text(), /CCIS checkout not found/); assert.match(w.text(), /Sample package bundle not found/);
  assert.ok(!w.calls.some((c) => c.startsWith('npm')));
  w.clean();
});

test('13 start only starts the database and the EMR; stop stops the database; usage errors exit 2', () => {
  const w = world({ env: GOOD_ENV });
  assert.equal(main(['start'], w.io), 0);
  assert.deepEqual(w.calls.slice(-2), ['docker compose up -d --wait db', 'node --env-file=.env server.js']);
  w.calls.length = 0; assert.equal(main(['stop'], w.io), 0); assert.deepEqual(w.calls, ['docker compose stop db']);
  assert.equal(main(['dance'], w.io), 2);
  w.clean();
});

test('14 start without a .env says to run setup', () => {
  const w = world();
  assert.equal(main(['start'], w.io), 1); assert.match(w.text(), /setup/); assert.ok(!w.calls.some((c) => c.startsWith('node ')));
  w.clean();
});

test('15 urlLines name the EMR, the two pages, the shared library and every demo login, never the password', () => {
  const l = urlLines({ env: { HOST: '127.0.0.1', PORT: '3000', SEED_PASSWORD: 'SecretPw99' }, dirs: { studio: '/s', ccis: '/c', emr: '/e' } }).join('\n');
  assert.match(l, /file:\/\/\/s\/index\.html/); assert.match(l, /file:\/\/\/c\/index\.html/); assert.ok(l.includes(MARKETPLACE_PAGES));
  for (const [u] of DEMO_USERS) assert.ok(l.includes(u));
  assert.ok(!l.includes('SecretPw99'));
});

test('16 setupSteps order is fixed: install, database, migrate, seed, import', () => {
  const s = setupSteps({ dirs: { emr: '/e', ccis: '/c' }, bundle: '/b.json', installed: {}, reinstall: false });
  assert.deepEqual(s.map((x) => x.args.slice(0, 3).join(' ')), ['ci', 'ci', 'compose up -d', 'run migrate', 'run seed', 'run packages:seed --']);
  assert.ok(s.every((x) => x.hint && x.name));
});
