// Row F37: the static server behind `npm start`. Synthetic data only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { makeServer } from '../scripts/serve.js';

const PAGE = readFileSync(new URL('../index.html', import.meta.url));
let server, base;
test.before(async () => { server = makeServer(); await new Promise((r) => server.listen(0, '127.0.0.1', r)); base = `http://127.0.0.1:${server.address().port}`; });
test.after(() => new Promise((r) => server.close(r)));

test('1. package.json has a start script that runs the server', () => {
  const p = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.equal(p.scripts.start, 'node scripts/serve.js');
});
test('2. / and /index.html return the built page byte for byte', async () => {
  for (const u of ['/', '/index.html', '/?x=1']) { const r = await fetch(base + u); assert.equal(r.status, 200); assert.match(r.headers.get('content-type'), /^text\/html/); assert.deepEqual(Buffer.from(await r.arrayBuffer()), PAGE); }
});
test('3. /healthz is 200 ok', async () => { const r = await fetch(base + '/healthz'); assert.equal(r.status, 200); assert.equal(await r.text(), 'ok'); });
test('4. any other path is 404, including files and traversal', async () => {
  for (const u of ['/package.json', '/src/studio-app.js', '/../package.json', '/%2e%2e/package.json', '/vendor/']) assert.equal((await fetch(base + u)).status, 404, u);
});
test('5. POST is 405; HEAD has headers and no body', async () => {
  assert.equal((await fetch(base + '/', { method: 'POST', body: 'x' })).status, 405);
  const h = await fetch(base + '/', { method: 'HEAD' }); assert.equal(h.status, 200); assert.equal((await h.text()).length, 0);
});
test('6. security headers are set', async () => {
  const r = await fetch(base + '/'); assert.equal(r.headers.get('x-content-type-options'), 'nosniff'); assert.equal(r.headers.get('x-frame-options'), 'DENY'); assert.equal(r.headers.get('referrer-policy'), 'no-referrer');
});
test('7. `npm start` style launch listens on $PORT', async () => {
  const port = 41000 + (process.pid % 2000);
  const child = spawn(process.execPath, ['scripts/serve.js'], { cwd: new URL('..', import.meta.url), env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'inherit'] });
  try {
    await new Promise((res, rej) => { child.stdout.on('data', (d) => /listening on port/.test(String(d)) && res()); child.once('error', rej); child.once('exit', () => rej(new Error('server exited'))); });
    const r = await fetch(`http://127.0.0.1:${port}/healthz`); assert.equal(r.status, 200);
  } finally { child.kill(); }
});
