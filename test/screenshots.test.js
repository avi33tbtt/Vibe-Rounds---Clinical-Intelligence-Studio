// Row U3.10: the screenshot baseline. Prototype. Synthetic data only. Not for clinical use.
// No Chrome needed for the first group (the comparison code and the committed baseline files). The last case takes real screenshots
// and is skipped locally when there is no Chrome (set CHROME_PATH); it fails when CI is set.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';
import { decodePng, diffShare, compare, capture, OUT, SCREENS, SIZES } from '../scripts/screenshots.js';

const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcTable[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
// A small RGB picture (filter 0 on every row) from a function of x and y.
function png(w, h, fn) {
  const rows = []; for (let y = 0; y < h; y++) { rows.push(Buffer.from([0])); for (let x = 0; x < w; x++) rows.push(Buffer.from(fn(x, y))); }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(Buffer.concat(rows))), chunk('IEND', Buffer.alloc(0))]);
}

test('diffShare: identical pictures differ by 0, one changed pixel in 100 by 1%, different sizes by 1', () => {
  const a = decodePng(png(10, 10, () => [10, 20, 30]));
  assert.equal(diffShare(a, decodePng(png(10, 10, () => [10, 20, 30]))), 0);
  assert.equal(diffShare(a, decodePng(png(10, 10, (x, y) => (x === 3 && y === 4 ? [255, 0, 0] : [10, 20, 30])))), 0.01);
  assert.equal(diffShare(a, decodePng(png(11, 10, () => [10, 20, 30]))), 1);
});

test('the committed baseline lists every screen at every size, each with a picture and a hash', () => {
  const manifest = JSON.parse(readFileSync(join(OUT, 'MANIFEST.json'), 'utf8'));
  const want = SCREENS.flatMap((id) => SIZES.map((s) => `${id}.${s.name}.png`));
  assert.deepEqual(Object.keys(manifest.screens).sort(), want.sort());
  for (const name of want) { assert.ok(existsSync(join(OUT, name)), name); assert.match(manifest.screens[name].sha, /^[0-9a-f]{16}$/); }
  assert.match(manifest.note, /Synthetic data only/);
});

test('compare: names a changed, a new and a missing screen, and ignores noise under the tolerance', () => {
  const dir = mkdtempSync(join(tmpdir(), 'studio-u310-'));
  try {
    const flat = png(20, 20, () => [200, 200, 200]), noisy = png(20, 20, (x, y) => (x === 0 && y === 0 ? [0, 0, 0] : [200, 200, 200])), different = png(20, 20, () => [0, 0, 0]);
    writeFileSync(join(dir, 'a.png'), flat); writeFileSync(join(dir, 'b.png'), flat); writeFileSync(join(dir, 'gone.png'), flat);
    writeFileSync(join(dir, 'MANIFEST.json'), JSON.stringify({ screens: { 'a.png': { sha: 'x' }, 'b.png': { sha: 'x' }, 'gone.png': { sha: 'x' } } }));
    const r = compare(new Map([['a.png', noisy], ['b.png', different], ['new.png', flat]]), [], dir);
    assert.deepEqual(r.changed.map((c) => c.name), ['b.png']);
    assert.deepEqual(r.added, ['new.png']);
    assert.deepEqual(r.gone, ['gone.png']);
    assert.equal(r.ok, false);
    assert.equal(compare(new Map([['a.png', flat], ['b.png', flat], ['gone.png', flat]]), [], dir).ok, true);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

const CHROME = ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].concat(process.env.CHROME_PATH || []).find((p) => existsSync(p));
const SKIP = !CHROME && !process.env.CI ? 'no Chrome found (set CHROME_PATH); required in CI' : false;
test('real Chrome: every screen is on the page and the picture has content (pixel match to the baseline is checked by `node scripts/screenshots.js`)', { skip: SKIP, timeout: 60000 }, async () => {
  if (!CHROME) throw new Error('Chrome was not found and CI is set');
  const { shots, missing } = await capture(CHROME);
  assert.deepEqual(missing, []);
  assert.equal(shots.size, SCREENS.length * SIZES.length);
  for (const [name, buf] of shots) assert.ok(buf.length > 500, `${name} looks empty`);
});
