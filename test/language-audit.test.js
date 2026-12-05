// Task U2.1: the language audit finds the listed words, reads only what a person can see, and writes a safe table.
// Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import jsdom from 'jsdom';
import { TERMS, findTerms, extractVisible, proseStrings, summarise, renderMarkdown, parseArgs, audit } from '../scripts/language-audit.js';

const { JSDOM } = jsdom;
const ROOT = fileURLToPath(new URL('../', import.meta.url));
const ids = (t) => findTerms(t).map((h) => h.id);

test('1 every Appendix A word is found, in either spelling and in the plural', () => {
  assert.deepEqual(ids('Choose a market folder'), ['market / marketplace']);
  assert.ok(ids('Artifacts and artefacts').includes('artefact'));
  assert.ok(ids('Download context envelope').includes('context envelope'));
  assert.ok(ids('Build publish bundle').includes('publish bundle'));
  assert.ok(ids('The checksum differs; SHA-256 too').includes('checksum'));
  assert.ok(ids('a pinned version').includes('pin / pinned'));
  assert.ok(ids('Codes & FHIR VERIFY: PLANNED').includes('VERIFY: PLANNED'));
  assert.ok(ids('refused: CCIS-V3-004').includes('error code'));
  assert.ok(ids('C2-IMM-CHANGED').includes('error code'));
  assert.ok(ids('parameter-not-enabled').includes('parameter not enabled'));
  assert.equal(TERMS.length, new Set(TERMS.map((t) => t[0])).size, 'term ids are unique');
});

test('2 plain words are not flagged, and a longer word does not match a short one', () => {
  assert.deepEqual(ids('Open a case and apply the pathway'), []);
  assert.deepEqual(ids('supermarket pinnacle elementary'), []);
});

test('3 extractVisible reads text and the four attributes, and skips script, style, hidden and display:none', () => {
  const dom = new JSDOM('<body><style>.x{display:none}</style><script>var a="market";</script>' +
    '<p>Shown text</p><p hidden>Hidden attr</p><p style="display:none">Hidden style</p><div class="x"><p>Hidden by sheet</p></div>' +
    '<input aria-label="Name box" placeholder="Type here" title="Tip"><img alt="Alt words"><button>Go</button></body>');
  const t = extractVisible(dom.window.document, dom.window).map((x) => x.text);
  assert.deepEqual(t, ['Shown text', 'Name box', 'Tip', 'Type here', 'Alt words', 'Go']);
  const all = extractVisible(dom.window.document, dom.window, { includeHidden: true }).map((x) => x.text);
  assert.ok(all.includes('Hidden attr') && all.includes('Hidden style') && all.includes('Hidden by sheet'));
  assert.ok(!all.some((x) => x.includes('var a')), 'script text is never read');
});

test('4 proseStrings keeps sentences and drops paths, css, code and comments', () => {
  const src = [
    "import { a } from './x.js';",
    "// a comment with a market in it",
    "const a = 'Load a market first.';",
    "const b = 'ccis-app-dom.js';",
    "const c = '.row > .cell { color: red; }';",
    "const d = `Needs data for ${x}`;",
    "const e = 'ok';",
  ].join('\n');
  const got = proseStrings(src);
  assert.deepEqual(got.map((x) => x.text), ['Load a market first.']);
  assert.equal(got[0].line, 3);
});

test('5 the table escapes pipes and newlines, and hostile markup is shown as text only', () => {
  const evil = '<img src=x onerror=alert(1)> | bad\nrow `marketplace`';
  const found = [{ app: 'Studio', via: 'first screen', where: 'p', text: evil, hits: findTerms(evil) }];
  const md = renderMarkdown({ found, scanned: [{ app: 'Studio', what: 'x' }], fileCounts: [{ app: 'Studio', n: 1 }] });
  const row = md.split('\n').find((l) => l.startsWith('| Studio | market'));
  assert.ok(row && !/[^\\]\|\s*bad/.test(row) && !row.includes('\n'));
  assert.equal((row.match(/(?<!\\)\|/g) || []).length, 5, 'exactly four cells');
});

test('6 summarise counts first-screen, hidden and code hits apart and sorts by first-screen count', () => {
  const h = (id) => ({ id, plain: 'p', kind: 'word' });
  const s = summarise([
    { app: 'A', via: 'in code', hits: [h('x')] }, { app: 'A', via: 'first screen', hits: [h('y')] },
    { app: 'B', via: 'page, hidden until used', hits: [h('x')] }, { app: 'B', via: 'first screen', hits: [h('y')] },
  ]);
  assert.deepEqual(s.map((e) => [e.id, e.first, e.hidden, e.code]), [['y', 2, 0, 0], ['x', 0, 1, 1]]);
});

test('7 arguments: unknown option and a missing value are refused', () => {
  assert.deepEqual(parseArgs(['--out', 'a.md']), { out: 'a.md' });
  assert.throws(() => parseArgs(['--nope', 'x']), /unknown option/);
  assert.throws(() => parseArgs(['--out']), /needs a value/);
});

test('8 on this repo alone: the run is repeatable, the first screen no longer shows "market" or "workspace" (U2.4a), code still has hits; nothing reaches the network', async () => {
  const a = await audit({ studio: ROOT, ccis: null, emr: null });
  const b = await audit({ studio: ROOT, ccis: null, emr: null });
  assert.deepEqual(a, b);
  const first = a.found.filter((f) => f.via === 'first screen').flatMap((f) => f.hits.map((h) => h.id));
  assert.ok(!first.includes('market / marketplace') && !first.includes('workspace'));
  assert.ok(a.found.some((f) => f.via === 'in code' && f.where.startsWith('src/')));
  const src = readFileSync(new URL('../scripts/language-audit.js', import.meta.url), 'utf8').replace(/^\s*\/\/.*$/gm, '');
  for (const bad of [/\bDate\b/, /Math\.random/, /node:(?:https?|net|dgram|dns)/, /\beval\b/]) assert.doesNotMatch(src, bad);
});

test('3b closed details text is hidden from the first screen but its summary is shown; open details is shown; still found with includeHidden', () => {
  const html = '<body><details><summary>Read more</summary><span>FHIR text</span></details><details open><summary>Open</summary><p>Visible text</p></details></body>';
  const dom = new JSDOM(html);
  const shown = extractVisible(dom.window.document, dom.window).map((x) => x.text);
  assert.deepEqual(shown, ['Read more', 'Open', 'Visible text']);
  const all = extractVisible(dom.window.document, dom.window, { includeHidden: true }).map((x) => x.text);
  assert.ok(all.includes('FHIR text'));
});
