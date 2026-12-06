// Row U3.10: screenshot baseline for the Studio page. Prototype. Synthetic data only. Not for clinical use.
// Takes real-Chrome screenshots of every key screen (each section of the page) at a desktop and a phone width, from the committed index.html over file://.
//   node scripts/screenshots.js --update   write docs/screenshots/*.png and docs/screenshots/MANIFEST.json (do this on purpose, then review the pictures)
//   node scripts/screenshots.js --check    take them again and list every screen that changed, is new, or is missing; exit 1 if any (default)
// A changed screen must be reviewed: open the new picture next to the baseline, then run --update and commit both with the change that caused it.
// Pictures differ a little between machines (fonts, rendering), so the baseline is made by one machine; a mismatch on another machine means "look", not "broken".
// A section counts as changed when more than TOLERANCE of its pixels differ (decoded PNG pixels, so the PNG encoder does not matter).
// Needs Chrome (set CHROME_PATH to point at one). No Chrome: prints one line and exits 0 locally, exits 1 when CI is set.
import { existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { inflateSync } from 'node:zlib';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import puppeteer from 'puppeteer-core';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const OUT = join(ROOT, 'docs', 'screenshots');
export const MANIFEST = join(OUT, 'MANIFEST.json');
export const TOLERANCE = 0.005; // share of pixels that may differ before a screen counts as changed
export const SIZES = [{ name: 'desktop', width: 1280, height: 900 }, { name: 'phone', width: 390, height: 800 }];
// The screens: the ids of the page's sections, in page order. A section that is not on the page is reported, not skipped silently.
export const SCREENS = ['start-here', 'catalogue', 'editor', 'composer', 'rules', 'composition', 'publish', 'shell-help'];

const CANDIDATES = [process.env.CHROME_PATH, '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'];

// Minimal PNG decoder (8-bit RGB/RGBA, non-interlaced: what Chrome writes) so two pictures can be compared by pixels.
export function decodePng(buf) {
  let pos = 8, w = 0, h = 0, ct = 0; const idat = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos), type = buf.toString('ascii', pos + 4, pos + 8), data = buf.subarray(pos + 8, pos + 8 + len);
    if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); ct = data[9]; if (data[8] !== 8 || data[12] !== 0) throw new Error('unsupported PNG'); }
    if (type === 'IDAT') idat.push(data);
    pos += 12 + len;
  }
  const bpp = ct === 6 ? 4 : ct === 2 ? 3 : 0; if (!bpp) throw new Error('unsupported PNG colour type');
  const raw = inflateSync(Buffer.concat(idat)), stride = w * bpp, out = Buffer.alloc(h * stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], src = y * (stride + 1) + 1, dst = y * stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? out[dst + x - bpp] : 0, b = y ? out[dst - stride + x] : 0, c = x >= bpp && y ? out[dst - stride + x - bpp] : 0;
      const v = raw[src + x];
      out[dst + x] = (f === 0 ? v : f === 1 ? v + a : f === 2 ? v + b : f === 3 ? v + ((a + b) >> 1)
        : (v + (() => { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); return pa <= pb && pa <= pc ? a : pb <= pc ? b : c; })())) & 255;
    }
  }
  return { w, h, bpp, px: out };
}
// Share of pixels that differ between two decoded pictures; 1 when the sizes differ.
export function diffShare(a, b) {
  if (a.w !== b.w || a.h !== b.h || a.bpp !== b.bpp) return 1;
  let n = 0; const total = a.w * a.h;
  for (let i = 0; i < total; i++) { const o = i * a.bpp; if (a.px[o] !== b.px[o] || a.px[o + 1] !== b.px[o + 1] || a.px[o + 2] !== b.px[o + 2]) n++; }
  return n / total;
}
const sha = (buf) => createHash('sha256').update(buf).digest('hex').slice(0, 16);
const fileOf = (id, size) => `${id}.${size}.png`;

export async function capture(chrome) {
  const noSandbox = process.env.CI || process.getuid?.() === 0;
  const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: noSandbox ? ['--no-sandbox'] : [] });
  const shots = new Map(), missing = [];
  try {
    for (const size of SIZES) {
      const page = await browser.newPage();
      await page.setViewport({ width: size.width, height: size.height, deviceScaleFactor: 1 });
      await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
      await page.goto(pathToFileURL(join(ROOT, 'index.html')).href);
      await page.evaluate(() => document.fonts?.ready);
      await new Promise((r) => setTimeout(r, 300));
      for (const id of SCREENS) {
        const el = await page.$(`#${id}`);
        if (!el) { missing.push(fileOf(id, size.name)); continue; }
        const box = await el.boundingBox();
        if (!box || box.width < 1 || box.height < 1) { missing.push(fileOf(id, size.name)); continue; }
        shots.set(fileOf(id, size.name), Buffer.from(await el.screenshot({ type: 'png' })));
      }
      await page.close();
    }
  } finally { await browser.close(); }
  return { shots, missing };
}

export function compare(shots, missing, baselineDir = OUT) {
  const manifest = existsSync(join(baselineDir, 'MANIFEST.json')) ? JSON.parse(readFileSync(join(baselineDir, 'MANIFEST.json'), 'utf8')) : { screens: {} };
  const changed = [], added = [], gone = [...missing];
  for (const [name, buf] of shots) {
    const base = join(baselineDir, name);
    if (!manifest.screens[name] || !existsSync(base)) { added.push(name); continue; }
    if (manifest.screens[name].sha === sha(buf)) continue;
    const share = diffShare(decodePng(readFileSync(base)), decodePng(buf));
    if (share > TOLERANCE) changed.push({ name, share });
  }
  for (const name of Object.keys(manifest.screens)) if (!shots.has(name) && !gone.includes(name)) gone.push(name);
  return { changed, added, gone, ok: !changed.length && !added.length && !gone.length };
}

async function main() {
  const chrome = CANDIDATES.find((p) => p && existsSync(p));
  if (!chrome) { console.log('No Chrome found (set CHROME_PATH). Screenshot check skipped.'); process.exit(process.env.CI ? 1 : 0); }
  const update = process.argv.includes('--update');
  const { shots, missing } = await capture(chrome);
  if (update) {
    if (missing.length) { console.error(`Not written: these screens are not on the page: ${missing.join(', ')}`); process.exit(1); }
    mkdirSync(OUT, { recursive: true });
    for (const f of readdirSync(OUT)) if (f.endsWith('.png')) rmSync(join(OUT, f));
    const screens = {};
    for (const [name, buf] of shots) { writeFileSync(join(OUT, name), buf); screens[name] = { sha: sha(buf), bytes: buf.length }; }
    writeFileSync(MANIFEST, JSON.stringify({ note: 'Prototype. Synthetic data only. Not for clinical use. Made by scripts/screenshots.js --update; review the pictures before committing.', tolerance: TOLERANCE, sizes: SIZES, screens }, null, 2) + '\n');
    console.log(`Wrote ${shots.size} screenshots to docs/screenshots/. Open them and look before you commit.`);
    return;
  }
  const r = compare(shots, missing);
  for (const c of r.changed) console.log(`CHANGED  ${c.name}  (${(c.share * 100).toFixed(2)}% of pixels)`);
  for (const n of r.added) console.log(`NEW      ${n}  (no baseline; run --update after you look at it)`);
  for (const n of r.gone) console.log(`MISSING  ${n}  (in the baseline or expected, not found on the page)`);
  console.log(r.ok ? `All ${shots.size} screens match the baseline.` : 'Review the changed screens, then run: node scripts/screenshots.js --update');
  process.exit(r.ok ? 0 : 1);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
