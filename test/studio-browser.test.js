// Row F32: one real-browser smoke test. Prototype. Synthetic data only. Not for clinical use.
// Loads the committed index.html over file:// in a real headless Chrome (no server, no network) and checks what jsdom cannot:
// the browser enforces the CSP, real file choosers and Blob downloads work, and the page requests nothing but itself.
// No Chrome: every case is skipped locally (set CHROME_PATH to point at one) and fails when CI is set.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import puppeteer from 'puppeteer-core';
import { element } from '../vendor/ccis/ccis-sdk-element.js';
import { emptyMarket, publishArtefact, indexText } from '../vendor/ccis/ccis-market.js';
import { checksumOf } from '../vendor/ccis/ccis-compile.js';
import { emptyWorkspace, putArtefact, saveWorkspace } from '../src/workspace.js';
import { workspaceDownload, WORKSPACE_FILE_NAME } from '../src/workspace-file.js';

const CANDIDATES = [
  process.env.CHROME_PATH,
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
];
const CHROME = CANDIDATES.find((p) => p && existsSync(p));
const SKIP = !CHROME && !process.env.CI ? 'no Chrome found (set CHROME_PATH); this test is required in CI' : false;
const OPTS = { skip: SKIP, timeout: 30000 };
const PAGE = pathToFileURL(resolve('index.html')).href;
const BANNER = 'Prototype. Synthetic data only. Not for clinical use.';
const IMG = '<img src=x onerror=alert(1)>';

const mk = (id, purpose = 'Demonstration.') => JSON.parse(JSON.stringify(element({
  manifest: { id, name: 'Demo element', type: 'contextual-element', version: '0.1.0', publisher: { name: 'Synthetic test publisher' }, standard: { version: '0.1.0' }, status: 'draft' },
  intent: { purpose, setting: 'Any.', population: 'Synthetic.', exclusions: [], rationale: 'Demonstration only.' },
  fields: [{ key: 'demoKey', label: 'Demo label', type: 'string', cardinality: { min: 0, max: 1 }, epistemic: ['absent'], sourceClasses: ['clinician-entered'] }],
  provenance: { origin: 'Demonstration', basis: 'None' },
})));
const workspaceOf = (artefacts) => { let ws = emptyWorkspace(); for (const a of artefacts) { const r = putArtefact(ws, a); assert.ok(r.ok, JSON.stringify(r)); ws = r.workspace; } return ws; };

const dirs = [];
const temp = () => { const d = mkdtempSync(join(tmpdir(), 'studio-f32-')); dirs.push(d); return d; };
let browser;
before(async () => {
  if (!CHROME) {
    if (process.env.CI) throw new Error('Chrome was not found and CI is set: the real-browser test is required in CI');
    return;
  }
  // Chrome refuses its sandbox when run as root (CI containers, some dev boxes).
  const noSandbox = process.env.CI || process.getuid?.() === 0;
  browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: noSandbox ? ['--no-sandbox'] : [] });
});
after(async () => {
  await browser?.close();
  for (const d of dirs) rmSync(d, { recursive: true, force: true });
});

// A fresh page that records requests, console errors, dialogs and the browser's own CSP violation reports.
async function openPage() {
  const page = await browser.newPage();
  const seen = { requests: [], failed: [], errors: [], dialogs: [] };
  page.on('request', (r) => seen.requests.push(r.url()));
  page.on('requestfailed', (r) => seen.failed.push(`${r.url()} ${r.failure()?.errorText}`));
  page.on('console', (m) => { if (m.type() === 'error') seen.errors.push(m.text().slice(0, 120)); });
  page.on('pageerror', (e) => seen.errors.push(String(e.message).slice(0, 120)));
  page.on('dialog', (d) => { seen.dialogs.push(d.message()); d.dismiss(); });
  await page.evaluateOnNewDocument(() => { // injected by the debugger, so the page's own CSP does not apply to it
    window.__csp = [];
    document.addEventListener('securitypolicyviolation', (e) => window.__csp.push(e.violatedDirective));
  });
  await page.goto(PAGE);
  return { page, seen };
}
// Choose files through Chrome's real file chooser, then give the page a moment to read them.
async function choose(page, selector, paths) {
  const input = await page.$(selector);
  const [chooser] = await Promise.all([page.waitForFileChooser({ timeout: 5000 }), input.click()]);
  await chooser.accept(paths);
  await new Promise((r) => setTimeout(r, 300));
}
const status = (page) => page.$eval('#status', (e) => e.textContent);
const clickButton = (page, scope, label) => page.evaluate((s, l) => {
  const b = [...document.querySelectorAll(`${s} button`)].find((x) => x.textContent === l);
  if (!b) throw new Error(`no button ${l} in ${s}`);
  b.click();
}, scope, label);
// Real downloads go to a folder we choose; wait until exactly one finished file is there.
const downloadLog = []; // what Chrome itself reports about downloads, shown when no file appears (F36b)
async function downloadsTo(dir) { // a browser-level session: Browser.* commands are not served to a page session
  const client = await browser.target().createCDPSession(); // kept open on purpose: closing it can end the download events
  downloadLog.length = 0;
  client.on('Browser.downloadWillBegin', (e) => downloadLog.push(`begin ${e.suggestedFilename}`));
  client.on('Browser.downloadProgress', (e) => downloadLog.push(`${e.state} ${e.receivedBytes}/${e.totalBytes}`));
  await client.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dir, eventsEnabled: true });
}
async function savedFiles(dir, count = 1) {
  for (let i = 0; i < 50; i += 1) {
    const names = readdirSync(dir).filter((n) => !n.endsWith('.crdownload'));
    if (names.length >= count && readdirSync(dir).every((n) => !n.endsWith('.crdownload'))) return names.sort();
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`no download appeared in ${dir}; folder holds [${readdirSync(dir).join(', ')}]; Chrome events [${downloadLog.join(' | ') || 'none'}]`);
}
const onlyFileRequests = (seen) => seen.requests.every((u) => u.startsWith('file:'));
const pageIsClean = (page) => page.evaluate(() => ({
  bad: document.querySelectorAll('img, iframe, object, embed, [onerror], [onclick]').length,
  scripts: document.querySelectorAll('script').length,
  csp: window.__csp,
}));

test('1 boots under the real CSP: banner, six sections, no errors, no violations, only the page file requested', OPTS, async () => {
  const { page, seen } = await openPage();
  assert.ok((await page.title()).length > 0);
  assert.ok((await page.evaluate(() => document.body.textContent)).includes(BANNER));
  assert.deepEqual(await page.$$eval('section', (s) => s.map((x) => x.id)), ['catalogue', 'editor', 'composer', 'composition', 'rules', 'publish']);
  assert.deepEqual(seen.errors, []);
  assert.deepEqual(await page.evaluate(() => window.__csp), []);
  assert.deepEqual(seen.failed, []);
  assert.ok(onlyFileRequests(seen), 'a request left the page file');
  await page.close();
});

test('2 the CSP holds: an injected script, an inline handler and fetch are all refused', OPTS, async () => {
  const { page } = await openPage();
  const fetched = await page.evaluate(async () => {
    const s = document.createElement('script');
    s.textContent = 'window.__ran = 1';
    document.body.append(s);
    const img = document.createElement('img');
    img.setAttribute('onerror', 'window.__ran2 = 1');
    img.src = 'missing.png';
    document.body.append(img);
    const out = await fetch('http://127.0.0.1:9/').then(() => 'reached', () => 'refused');
    await new Promise((r) => setTimeout(r, 200));
    return out;
  });
  assert.equal(fetched, 'refused');
  assert.equal(await page.evaluate(() => window.__ran), undefined);
  assert.equal(await page.evaluate(() => window.__ran2), undefined);
  assert.ok((await page.evaluate(() => window.__csp)).length >= 1, 'the browser reported no violation');
  await page.close();
});

test('3 a market folder through the real folder input lists in the catalogue and opens in the editor', OPTS, async () => {
  const dir = temp();
  const market = join(dir, 'market');
  let m = emptyMarket();
  const r = publishArtefact({ market: m, artefact: mk('dm.core') });
  assert.ok(r.ok, JSON.stringify(r));
  m = r.market;
  mkdirSync(market, { recursive: true });
  writeFileSync(join(market, 'index.json'), indexText(m));
  for (const [p, text] of Object.entries(m.files)) { mkdirSync(join(market, p, '..'), { recursive: true }); writeFileSync(join(market, p), text); }
  const { page, seen } = await openPage();
  await choose(page, '#catalogue input', [market]);
  assert.match(await status(page), /^Market loaded: 1 entries\./);
  const sel = 'select[aria-label="Question set in the loaded catalogue"]';
  const value = await page.$eval(sel, (s) => [...s.options].find((o) => o.value !== '').value);
  await page.select(sel, value);
  await clickButton(page, '#editor', 'Open');
  assert.equal(await page.$eval('[data-where="text.purpose"]', (e) => e.value), 'Demonstration.');
  assert.deepEqual(seen.errors, []);
  assert.deepEqual(await page.evaluate(() => window.__csp), []);
  await page.close();
});

test('4 Save work file downloads the real file and Open work file reads it back', OPTS, async () => {
  const dir = temp();
  const ws = workspaceOf([mk('dm.core')]);
  const file = join(dir, 'in.json');
  writeFileSync(file, saveWorkspace(ws));
  const out = join(dir, 'out');
  mkdirSync(out);
  const { page } = await openPage();
  await downloadsTo(out);
  await choose(page, 'input[aria-label="Open work file"]', [file]);
  assert.equal(await status(page), 'Opened a workspace with 1 artefacts.');
  await clickButton(page, '#editor', 'Save work file');
  assert.deepEqual(await savedFiles(out), [WORKSPACE_FILE_NAME]);
  assert.equal(readFileSync(join(out, WORKSPACE_FILE_NAME), 'utf8'), workspaceDownload(ws).text);
  assert.match(await status(page), /^Downloaded studio-workspace\.json \(1 artefacts\)\./);
  await choose(page, 'input[aria-label="Open work file"]', [join(out, WORKSPACE_FILE_NAME)]);
  assert.equal(await status(page), 'Opened a workspace with 1 artefacts. Your earlier workspace was replaced.');
  await page.close();
});

test('5 a publish download is a real file named with __ for / and holds the bytes the checksum names', OPTS, async () => {
  const dir = temp();
  const file = join(dir, 'in.json');
  writeFileSync(file, saveWorkspace(workspaceOf([mk('dm.core')])));
  const out = join(dir, 'out');
  mkdirSync(out);
  const { page } = await openPage();
  await downloadsTo(out);
  await choose(page, 'input[aria-label="Open work file"]', [file]);
  await clickButton(page, '#publish', 'Build share package');
  await new Promise((r) => setTimeout(r, 300));
  const rows = await page.$$eval('#publish tbody tr', (trs) => trs.map((tr) => [...tr.querySelectorAll('td')].map((td) => td.textContent)));
  const row = rows.find((r) => r[0].includes('/'));
  assert.ok(row, 'a market row with a folder path');
  await page.evaluate((name) => {
    const tr = [...document.querySelectorAll('#publish tbody tr')].find((t) => t.querySelector('td').textContent === name);
    tr.querySelector('button').click();
  }, row[0]);
  const expected = row[0].replace(/\//g, '__');
  assert.deepEqual(await savedFiles(out), [expected]);
  assert.equal(checksumOf(readFileSync(join(out, expected), 'utf8')), row[3]);
  await page.close();
});

test('6 a hostile workspace file opens as data: no dialog, no markup, no violation', OPTS, async () => {
  const dir = temp();
  const file = join(dir, 'hostile.json');
  writeFileSync(file, saveWorkspace(workspaceOf([mk('dm.core', IMG)])));
  const { page, seen } = await openPage();
  await choose(page, 'input[aria-label="Open work file"]', [file]);
  assert.equal(await status(page), 'Opened a workspace with 1 artefacts.');
  await clickButton(page, '#publish', 'Build share package');
  await new Promise((r) => setTimeout(r, 300));
  assert.deepEqual(await pageIsClean(page), { bad: 0, scripts: 1, csp: [] });
  assert.deepEqual(seen.dialogs, []);
  assert.deepEqual(seen.errors, []);
  assert.ok(onlyFileRequests(seen));
  await page.close();
});
