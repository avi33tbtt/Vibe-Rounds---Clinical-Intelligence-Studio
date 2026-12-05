// Task U2.1: find the words a clinician will not understand, on the first screen of each app and in the code that draws the rest.
// Synthetic data only. Not for clinical use.
//
//   node scripts/language-audit.js [--root <folder holding the checkouts>] [--studio <dir>] [--ccis <dir>] [--emr <dir>]
//                                  [--out <file>]        write the Markdown table there instead of printing it
//
// Two kinds of row:
//   "first screen"  the page is loaded in jsdom (its scripts run, the network is cut) and every piece of text a person can see is read:
//                   text, button and option text, and the attributes aria-label, title, placeholder, alt. Hidden parts are skipped.
//   "in code"       the quoted strings in the files that draw the other screens, when they read like prose. A string seen here may be
//                   shown only in some state, so it is a lead, not a proof that a screen shows it.
// The word list is Appendix A of INTEGRATION_UX_PLAN.md plus the codes and developer words named in section 1. It only flags; it never
// changes a word. Exit 0 always (it is a report). Offline, no clock, no randomness: the same checkouts give the same table.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import jsdom from 'jsdom';
import { REPO_DIR_NAMES } from './check-pins.js';

const { JSDOM, VirtualConsole, requestInterceptor } = jsdom;

export const BANNER = 'Prototype. Synthetic data only. Not for clinical use.';

// id, pattern, the proposed plain word (Appendix A, a draft until U2.2), kind.
export const TERMS = Object.freeze([
  ['artefact', /\bartefacts?\b|\bartifacts?\b/i, 'item', 'word'],
  ['element', /\belements?\b/i, 'question set', 'word'],
  ['concept', /\bconcepts?\b/i, 'clinical item (label first)', 'word'],
  ['concept ownership', /\bconcept[- ]ownership\b|\bowner of (?:a |the )?concept\b/i, 'who defines this question', 'word'],
  ['rule pack', /\brule[- ]packs?\b/i, 'record checks', 'word'],
  ['analytics package', /\banalytics[- ]packages?\b/i, 'analysis', 'word'],
  ['market / marketplace', /\bmarket(?:place)?\b/i, 'shared library', 'word'],
  ['publish bundle', /\bpublish[- ]bundles?\b/i, 'share package', 'word'],
  ['bundle', /\bbundles?\b/i, 'share package', 'word'],
  ['context envelope', /\b(?:context[- ])?envelopes?\b/i, 'case snapshot', 'word'],
  ['run record', /\brun[- ]records?\b/i, 'analysis result', 'word'],
  ['checksum', /\bchecksums?\b|\bsha-?256\b/i, 'fingerprint', 'word'],
  ['pin / pinned', /\bpinn?(?:ed|ing)?\b/i, 'locked version', 'word'],
  ['informatician', /\binformaticians?\b/i, 'clinical informatics reviewer', 'word'],
  ['workspace', /\bworkspaces?\b/i, 'work file', 'word'],
  ['blocker', /\bblockers?\b/i, 'problem to fix first', 'word'],
  ['parameter not enabled', /\bparameter[- ]not[- ]enabled\b/i, 'needs a local setting', 'code'],
  ['FHIR / LLM', /\bfhir\b|\bllm\b/i, '(developer term: hide behind Advanced)', 'word'],
  ['VERIFY: PLANNED', /\bverify:\s*planned\b/i, '(developer label: hide behind Advanced)', 'code'],
  ['error code', /\bCCIS-[A-Z][A-Z0-9]*(?:-[A-Z0-9]+)+\b|\bC\d-[A-Z]{2,}-[A-Z0-9]+\b|\bC\d-[A-Z]{2,}\b/, 'plain message, code in details (U2.5)', 'code'],
]);

// ---- pure: which terms does this text contain ----
export function findTerms(text) {
  const hits = [];
  for (const [id, re, plain, kind] of TERMS) if (re.test(String(text))) hits.push({ id, plain, kind });
  return hits;
}

// ---- pure: the visible text of a loaded document ----
const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'HEAD', 'TITLE', 'META', 'LINK']);
const ATTRS = ['aria-label', 'title', 'placeholder', 'alt'];
const squash = (s) => String(s).replace(/\s+/g, ' ').trim();

// Returns [{ kind: 'text' | 'attribute', text, where }] in document order. `where` is a short selector-like locator.
export function extractVisible(document, view = document.defaultView, { includeHidden = false } = {}) {
  const out = [];
  const hidden = new Map();
  const isHidden = (el) => {
    if (!el) return false;
    if (hidden.has(el)) return hidden.get(el);
    let h = false;
    if (SKIP_TAGS.has(el.tagName)) h = true;
    else if (includeHidden) h = false;
    else if (el.hasAttribute('hidden') || el.getAttribute('aria-hidden') === 'true') h = true;
    else if (el.parentElement && el.parentElement.tagName === 'DETAILS' && !el.parentElement.hasAttribute('open') && el !== el.parentElement.querySelector(':scope > summary')) h = true; // closed details: only its summary is on screen
    else {
      try { h = view.getComputedStyle(el).display === 'none'; } catch { h = false; }
      if (!h) h = isHidden(el.parentElement);
    }
    hidden.set(el, h);
    return h;
  };
  const where = (el) => `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}`;
  const walk = (node) => {
    if (node.nodeType === 3) {
      const t = squash(node.nodeValue);
      if (t && !isHidden(node.parentElement)) out.push({ kind: 'text', text: t, where: where(node.parentElement) });
    } else if (node.nodeType === 1) {
      if (isHidden(node)) return;
      for (const a of ATTRS) if (node.hasAttribute(a) && squash(node.getAttribute(a))) out.push({ kind: 'attribute', text: squash(node.getAttribute(a)), where: `${where(node)}[${a}]` });
      if (node.tagName === 'INPUT' && ['button', 'submit'].includes(node.type) && squash(node.value)) out.push({ kind: 'text', text: squash(node.value), where: where(node) });
      for (const c of node.childNodes) walk(c);
    }
  };
  if (document.body) walk(document.body);
  return out;
}

// ---- pure: quoted strings in a source file that read like prose ----
// Returns [{ text, line }]. Comments are skipped. A string counts when it has a space, a letter run of 3 or more, and is not a path, a CSS value or code.
export function proseStrings(source) {
  const out = [];
  const lines = String(source).split(/\r?\n/);
  lines.forEach((raw, i) => {
    const line = raw.replace(/^\s*\/\/.*$/, '').replace(/\s\/\/\s.*$/, '');
    for (const m of line.matchAll(/'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"|`((?:[^`\\$]|\\.|\$(?!\{))*)`/g)) {
      const t = squash(m[1] ?? m[2] ?? m[3] ?? '');
      if (t.length < 8 || !/ /.test(t) || !/[A-Za-z]{3,}/.test(t)) continue;
      if (/^(?:\.{0,2}\/|https?:|node:|[#.][\w-]+\s*[{,>]|[\w-]+\s*:\s*[\w#(-]+;?$)/.test(t)) continue;   // path, url, css
      if (/[{};]|=>|\)\s*\{/.test(t)) continue;                                                           // code, not prose
      out.push({ text: t, line: i + 1 });
    }
  });
  return out;
}

// ---- pure: build and render the table ----
// found: [{ app, via: 'first screen' | 'in code', where, text, hits[] }]
export function summarise(found) {
  const by = new Map();
  for (const f of found) for (const h of f.hits) {
    const e = by.get(h.id) || { id: h.id, plain: h.plain, first: 0, hidden: 0, code: 0, apps: new Set() };
    if (f.via === 'first screen') e.first += 1; else if (f.via === 'in code') e.code += 1; else e.hidden += 1;
    e.apps.add(f.app);
    by.set(h.id, e);
  }
  return [...by.values()].sort((a, b) => b.first - a.first || b.hidden - a.hidden || b.code - a.code || (a.id < b.id ? -1 : 1));
}

const cell = (s, n = 90) => { const t = squash(s).replace(/\|/g, '\\|'); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };

export function renderMarkdown({ found, scanned, fileCounts }) {
  const sum = summarise(found);
  const lines = [];
  lines.push('# Language audit (task U2.1)', '', `**${BANNER}**`, '',
    'Generated by `node scripts/language-audit.js`. Re-run it and replace this file whenever wording changes. The proposed plain words are Appendix A of `INTEGRATION_UX_PLAN.md`: **draft until a clinician and an informatician decide them (U2.2)**.', '',
    '## What this audit is, and is not', '',
    '- **First screen** rows come from loading each app\'s page in jsdom and reading what a person can see before clicking anything. jsdom has no layout, so \"hidden\" means `hidden`, `aria-hidden`, or a computed `display: none`.',
    '- **Hidden until used** rows are text in the page\'s own markup that is not visible on the first screen (other tabs, panels, dialogs).',
    '- **In code** rows are quoted strings in the files that draw the other screens. A string found there may show only in one state, or never; treat each as a lead.',
    '- It does **not** render every state of every screen, does not read data loaded at run time (labels from a market, error text from a server), and does not judge whether a word is clear. It only finds the words on the list.', '',
    `Scanned: ${scanned.map((s) => `${s.app} ${s.what}`).join('; ')}.`, '',
    '## Terms found', '',
    '| Term | On first screens | Elsewhere in the page (hidden until used) | In code | Apps | Proposed plain word (draft) |', '|---|---|---|---|---|---|',
    ...sum.map((e) => `| ${cell(e.id)} | ${e.first} | ${e.hidden} | ${e.code} | ${[...e.apps].sort().join(', ')} | ${cell(e.plain)} |`), '');
  const terms = new Set(TERMS.map((t) => t[0]));
  const missing = [...terms].filter((t) => !sum.some((e) => e.id === t));
  if (missing.length) lines.push(`Not found anywhere scanned: ${missing.map((m) => `\`${m}\``).join(', ')}.`, '');
  lines.push('## First screens: every hit', '', '| App | Term | Where | Text |', '|---|---|---|---|');
  const first = found.filter((f) => f.via === 'first screen');
  if (!first.length) lines.push('| | | | none |');
  for (const f of first) for (const h of f.hits) lines.push(`| ${f.app} | ${cell(h.id)} | ${cell(f.where, 40)} | ${cell(f.text)} |`);
  lines.push('', '## Elsewhere in the page: hidden until used (counts per app and term, up to three examples each)', '', '| App | Term | Hits | Examples |', '|---|---|---|---|');
  const hid = new Map();
  for (const f of found.filter((x) => x.via === 'page, hidden until used')) for (const h of f.hits) {
    const k = `${f.app}\u0000${h.id}`; const e = hid.get(k) || { app: f.app, id: h.id, n: 0, ex: [] };
    e.n += 1; if (e.ex.length < 3) e.ex.push(f.text); hid.set(k, e);
  }
  const hrows = [...hid.values()].sort((a, b) => b.n - a.n || (a.id < b.id ? -1 : 1));
  if (!hrows.length) lines.push('| | | | none |');
  for (const r of hrows) lines.push(`| ${r.app} | ${cell(r.id)} | ${r.n} | ${r.ex.map((x) => cell(x, 50)).join(' / ')} |`);
  lines.push('', '## In code: counts per file, with up to three examples', '', '| App | File | Hits | Examples (term: text) |', '|---|---|---|---|');
  const files = new Map();
  for (const f of found.filter((x) => x.via === 'in code')) {
    const k = `${f.app}\u0000${f.where.split(':')[0]}`;
    const e = files.get(k) || { app: f.app, file: f.where.split(':')[0], n: 0, ex: [] };
    e.n += f.hits.length;
    if (e.ex.length < 3) e.ex.push(`${f.hits[0].id}: ${f.text}`);
    files.set(k, e);
  }
  const rows = [...files.values()].sort((a, b) => b.n - a.n || (a.file < b.file ? -1 : 1));
  if (!rows.length) lines.push('| | | | none |');
  for (const r of rows) lines.push(`| ${r.app} | ${cell(r.file, 50)} | ${r.n} | ${r.ex.map((x) => cell(x, 60)).join(' / ')} |`);
  lines.push('', `Files read: ${fileCounts.map((c) => `${c.app} ${c.n}`).join(', ')}.`, '');
  return lines.join('\n');
}

// ---- disk and jsdom (only used by main) ----
const PAGES = [
  { app: 'Studio', dir: 'studio', file: 'index.html', code: [['src', /\.js$/]] },
  { app: 'CCIS', dir: 'ccis', file: 'index.html', code: [['.', /^ccis-app[\w-]*\.js$/]] },
  { app: 'EMR', dir: 'emr', file: 'emr-enhancer.html', code: [['modules', /\.js$/]] },
];

// Only local files load; anything else (a web address) is refused with a 403, so the run is offline.
const localOnly = { interceptors: [requestInterceptor((request) => (request.url.startsWith('file:') ? undefined : new Response('', { status: 403 })))] };

async function firstScreen(file) {
  let errors = 0;
  const vc = new VirtualConsole();
  vc.on('jsdomError', () => { errors += 1; });
  const dom = await JSDOM.fromFile(file, {
    runScripts: 'dangerously', resources: localOnly, pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(w) { w.fetch = () => Promise.reject(new Error('offline')); w.XMLHttpRequest = function () { throw new Error('offline'); }; },
  });
  await new Promise((r) => setTimeout(r, 400));
  const shown = extractVisible(dom.window.document, dom.window);
  const all = extractVisible(dom.window.document, dom.window, { includeHidden: true });
  dom.window.close();
  return { shown, all, errors };
}

export async function audit(dirs) {
  const found = [], scanned = [], fileCounts = [];
  for (const p of PAGES) {
    const dir = dirs[p.dir];
    if (!dir) { scanned.push({ app: p.app, what: 'NOT FOUND (checkout missing)' }); continue; }
    const page = join(dir, p.file);
    if (existsSync(page)) {
      const { shown, all, errors } = await firstScreen(page);
      scanned.push({ app: p.app, what: `${p.file}: ${shown.length} pieces of text on the first screen, ${all.length} in the whole page${errors ? `, ${errors} script error(s) while loading` : ''}` });
      const seen = new Set(shown.map((x) => `${x.where}\u0000${x.text}`));
      for (const it of shown) { const hits = findTerms(it.text); if (hits.length) found.push({ app: p.app, via: 'first screen', where: it.where, text: it.text, hits }); }
      for (const it of all) { if (seen.has(`${it.where}\u0000${it.text}`)) continue; const hits = findTerms(it.text); if (hits.length) found.push({ app: p.app, via: 'page, hidden until used', where: it.where, text: it.text, hits }); }
    } else scanned.push({ app: p.app, what: `${p.file} NOT FOUND` });
    let n = 0;
    for (const [sub, re] of p.code) {
      const d = join(dir, sub);
      if (!existsSync(d)) continue;
      for (const f of readdirSync(d).filter((x) => re.test(x) && !/glossary/.test(x)).sort()) { // the glossary files list the jargon words on purpose (U2.3)
        n += 1;
        for (const s of proseStrings(readFileSync(join(d, f), 'utf8'))) {
          const hits = findTerms(s.text);
          if (hits.length) found.push({ app: p.app, via: 'in code', where: `${sub === '.' ? '' : `${sub}/`}${f}:${s.line}`, text: s.text, hits });
        }
      }
    }
    fileCounts.push({ app: p.app, n });
  }
  return { found, scanned, fileCounts };
}

export function parseArgs(argv) {
  const o = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!['--root', '--studio', '--ccis', '--emr', '--out'].includes(a)) throw new Error(`unknown option: ${a}`);
    if (i + 1 >= argv.length) throw new Error(`${a} needs a value`);
    o[a.slice(2)] = argv[++i];
  }
  return o;
}

export function locateDirs(opts, studioDir) {
  const root = resolve(opts.root || join(studioDir, '..'));
  const find = (names, marker) => { const n = names.find((x) => existsSync(join(root, x, marker))); return n ? join(root, n) : null; };
  return {
    studio: opts.studio ? resolve(opts.studio) : studioDir,
    ccis: opts.ccis ? resolve(opts.ccis) : find(REPO_DIR_NAMES.ccis, 'ccis-cli.js'),
    emr: opts.emr ? resolve(opts.emr) : find(REPO_DIR_NAMES.emr, 'emr-enhancer.html'),
  };
}

export async function main(argv = process.argv.slice(2), out = (s) => process.stdout.write(`${s}\n`)) {
  let opts;
  try { opts = parseArgs(argv); } catch (e) { out(`language-audit: ${e.message}`); return 2; }
  const studioDir = resolve(fileURLToPath(new URL('..', import.meta.url)));
  const md = renderMarkdown(await audit(locateDirs(opts, studioDir)));
  if (opts.out) { writeFileSync(opts.out, md.endsWith('\n') ? md : `${md}\n`); out(`language-audit: wrote ${opts.out}`); } else out(md);
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().then((c) => process.exit(c));
