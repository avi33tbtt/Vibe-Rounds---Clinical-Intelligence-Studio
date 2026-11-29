// F30a: source sweep and hostile-test coverage audit. Plain Node, reads src only.
// Prototype. Synthetic data only. Not for clinical use.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';

const SRC = new URL('../src/', import.meta.url);
const TESTS = new URL('../test/', import.meta.url);
const strip = (s) => s.split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
const files = () => readdirSync(SRC).filter((f) => f.endsWith('.js')).sort();
const read = (f) => strip(readFileSync(new URL(f, SRC), 'utf8'));

const SINKS = [/innerHTML/, /outerHTML/, /insertAdjacentHTML/, /document\.write/, /\beval\(/, /new Function/, /setAttribute\(\s*['"]on/, /\.on[a-z]+\s*=[^=]/, /srcdoc/, /importScripts/, /window\.open/, /postMessage/, /document\.cookie/];
const NET_STORE = [/\bfetch\(/, /XMLHttpRequest/, /WebSocket/, /EventSource/, /sendBeacon/, /localStorage/, /sessionStorage/, /indexedDB/, /\bnavigator\./];
const hits = (text, list) => list.filter((re) => re.test(text)).map(String);
const sweep = (list) => files().flatMap((f) => hits(read(f), list).map((p) => `${f}: ${p}`));

// Download links: publish-view makes one with createElement; the page entry makes one with makeDom. Both from an object URL.
const HREF_OK = { 'publish-view.js': 1, 'studio-app.js': 1 };

const VIEWS = files().filter((f) => /view|mount/.test(f) || ['pathway-composer.js', 'rule-composer.js', 'check-panel.js', 'field-concepts.js', 'concept-picker.js', 'concept-report.js'].includes(f));
// Module -> test files that exercise it. page-mounts only calls the mounts and builds no DOM itself.
const TABLE = Object.fromEntries(VIEWS.filter((f) => f !== 'page-mounts.js').map((f) => {
  const m = f.replace(/\.js$/, '');
  const own = { 'check-panel': ['wire-check'], 'field-concepts': ['wire-concepts', 'field-concepts'] }[m] ?? [m];
  return [m, own];
}));
const NAMES_HOSTILE = /hostile|markup|onerror/i;
const covered = (tests) => tests.some((t) => existsSync(new URL(`${t}.test.js`, TESTS)) && NAMES_HOSTILE.test(readFileSync(new URL(`${t}.test.js`, TESTS), 'utf8')));
const UNCOVERED = [];

test('1 no unsafe sink in any source file', () => {
  assert.deepEqual(sweep(SINKS), []);
});

test('2 no network, storage or navigator use in any source file', () => {
  assert.deepEqual(sweep(NET_STORE), []);
});

test('3 createElement and href/src assignments appear only where listed', () => {
  const made = files().filter((f) => /createElement/.test(read(f)));
  assert.deepEqual(made, ['publish-view.js']);
  assert.equal((read('publish-view.js').match(/createElement/g) ?? []).length, 1);
  for (const f of files()) {
    const n = (read(f).match(/\.(href|src)\s*=[^=]/g) ?? []).length;
    assert.equal(n, HREF_OK[f] ?? 0, `${f} assigns href or src ${n} times`);
    if (n) assert.match(read(f), /createObjectURL/, `${f} must take the link from an object URL`);
  }
});

test('4 every view or mount module draws through makeDom', () => {
  assert.ok(VIEWS.length >= 20);
  const missing = VIEWS.filter((f) => f !== 'page-mounts.js' && !/import\s*\{[^}]*\bmakeDom\b[^}]*\}\s*from\s*'\.\.\/vendor\/ccis\/ccis-app-dom\.js'/.test(read(f)));
  assert.deepEqual(missing, []);
});

test('5 hostile-test coverage: the uncovered list equals UNCOVERED', () => {
  assert.deepEqual(Object.keys(TABLE).sort(), VIEWS.filter((f) => f !== 'page-mounts.js').map((f) => f.replace(/\.js$/, '')).sort());
  const uncovered = Object.entries(TABLE).filter(([, t]) => !covered(t)).map(([m]) => m).sort();
  assert.deepEqual(uncovered, UNCOVERED);
});

test('6 every pattern in the sweep catches a fake source line', () => {
  const fakes = ['a.innerHTML = x', 'a.outerHTML = x', 'a.insertAdjacentHTML("x", y)', 'document.write(x)', 'eval(x)', 'new Function(x)', "a.setAttribute('onclick', x)", 'a.onclick = f', 'f.srcdoc = x', 'importScripts(x)', 'window.open(x)', 'w.postMessage(x)', 'document.cookie = x'];
  assert.equal(fakes.length, SINKS.length);
  SINKS.forEach((re, i) => assert.match(fakes[i], re, String(re)));
  const net = ['fetch(u)', 'new XMLHttpRequest()', 'new WebSocket(u)', 'new EventSource(u)', 'navigator.sendBeacon(u)', 'localStorage.x', 'sessionStorage.x', 'indexedDB.open(x)', 'navigator.userAgent'];
  NET_STORE.forEach((re, i) => assert.ok(net.some((s) => re.test(s)), String(re)));
  assert.deepEqual(hits('fetch(u); localStorage.x', NET_STORE).length, 2);
});

test('7 comment lines are skipped and a view file with no table entry would be seen', () => {
  assert.equal(strip('// a.innerHTML = x\nok()'), 'ok()');
  assert.ok(VIEWS.includes('publish-view.js') && VIEWS.includes('page-mounts.js'));
});
