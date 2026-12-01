// Row F10a: workspace file buttons on the built page (jsdom) and the pure helpers. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { buildApp } from '../scripts/build-app.js';
import { emptyWorkspace, putArtefact, saveWorkspace } from '../src/workspace.js';
import { newForm, setText, setField, elementFromForm } from '../src/element-form.js';
import { workspaceDownload, workspaceFromFileText, WORKSPACE_FILE_NAME, EMPTY_SENTENCE } from '../src/workspace-file.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const open = () => {
  const downloads = [];
  const revoked = [];
  const timers = [];
  const dom = new JSDOM(html, {
    runScripts: 'dangerously',
    beforeParse(w) {
      const boom = () => { throw new Error('forbidden'); };
      w.fetch = boom; w.XMLHttpRequest = boom; w.WebSocket = boom;
      for (const k of ['localStorage', 'sessionStorage', 'indexedDB']) Object.defineProperty(w, k, { get: boom, configurable: true });
      w.URL.createObjectURL = (blob) => { downloads.push({ blob }); return 'blob:stub'; };
      w.URL.revokeObjectURL = (u) => revoked.push(u);
      w.setTimeout = (f) => { timers.push(f); return 0; };
      w.HTMLAnchorElement.prototype.click = function click() { downloads[downloads.length - 1].name = this.download; };
    },
  });
  const { document } = dom.window;
  const q = (sel) => [...document.querySelectorAll(sel)];
  const fire = (n, type = 'change') => n.dispatchEvent(new dom.window.Event(type, { bubbles: true }));
  const btn = (t) => q('button').find((b) => b.textContent === t);
  const where = (w) => q('[data-where]').find((c) => c.getAttribute('data-where') === w);
  const set = (w, v) => { const c = where(w); c.value = v; fire(c); };
  const tick = (ms = 30) => new Promise((r) => setTimeout(r, ms));
  const fill = () => {
    for (const [n, v] of Object.entries({ id: 'demo.element', name: 'Demo', version: '0.1.0', publisherName: 'Synthetic', purpose: 'P.', setting: 'S.', population: 'Q.', rationale: 'R.', origin: 'O', basis: 'B' })) set(`text.${n}`, v);
    set('fields.0.key', 'demoKey'); set('fields.0.label', 'Demo label');
    for (const [name, value] of [['epistemic', 'absent'], ['sourceClasses', 'clinician-entered']]) { const c = q('input[type="checkbox"]').find((x) => x.getAttribute('data-name') === name && x.value === value); c.checked = true; fire(c); }
  };
  const saveOne = () => { btn('New question set').click(); fill(); btn('Check and build').click(); btn('Save to work file').click(); };
  const fileInput = () => q('#editor input[type="file"]')[0];
  const give = async (text, name = 'w.json') => { Object.defineProperty(fileInput(), 'files', { value: [{ name, text: async () => text }], configurable: true }); fire(fileInput()); await tick(); };
  return { dom, document, q, btn, saveOne, give, downloads, revoked, timers, status: () => document.getElementById('status').textContent };
};
// A workspace text made through the real page flow, reused by cases 4 and 5.
const tampered = (text) => { const f = JSON.parse(text); f.artefacts[0].checksum = `${f.artefacts[0].checksum.slice(0, -4)}0000`; return JSON.stringify(f); };
const pageWorkspaceText = async () => {
  const p = open();
  p.saveOne();
  p.btn('Save work file').click();
  return p.downloads[0].blob.text();
};

test('1 the page has Save work file and the file input', () => {
  const { btn, q } = open();
  assert.ok(btn('Save work file'));
  assert.equal(q('#editor input[aria-label="Open work file"]').length, 1);
});

test('2 Save work file with an empty workspace says so and downloads nothing', () => {
  const { btn, status, downloads } = open();
  btn('Save work file').click();
  assert.equal(status(), EMPTY_SENTENCE);
  assert.equal(downloads.length, 0);
});

test('3 after Save to work file, Save work file downloads the F4 file and revokes the URL', async () => {
  const p = open();
  p.saveOne();
  p.btn('Save work file').click();
  assert.equal(p.downloads.length, 1);
  assert.equal(p.downloads[0].name, WORKSPACE_FILE_NAME);
  assert.equal(p.status(), 'Downloaded studio-workspace.json (1 artefacts). Nothing has been published.');
  assert.deepEqual(p.revoked, []); // not at once: Chrome may still be reading the Blob
  p.timers.forEach((f) => f());
  assert.deepEqual(p.revoked, ['blob:stub']);
  assert.equal(JSON.parse(await p.downloads[0].blob.text()).format, 'studio-workspace/1');
});

test('4 Open work file with that text says the count; a second open says replaced', async () => {
  const text = await pageWorkspaceText();
  const p = open();
  await p.give(text);
  assert.equal(p.status(), 'Opened a workspace with 1 artefacts.');
  await p.give(text);
  assert.equal(p.status(), 'Opened a workspace with 1 artefacts. Your earlier workspace was replaced.');
});

test('5 bad JSON, wrong format and a tampered checksum are refused and the workspace stays', async () => {
  const text = await pageWorkspaceText();
  const p = open();
  await p.give(text);
  for (const bad of ['{not json', JSON.stringify({ format: 'other/9', artefacts: [] }), tampered(text)]) {
    await p.give(bad);
    assert.match(p.status(), /The workspace was not changed\.$/);
  }
  p.btn('Save work file').click();
  assert.equal(p.downloads.length, 1);
  assert.equal(await p.downloads[0].blob.text(), text);
});

test('6 hostile file names and content never reach the page as markup or text', async () => {
  const p = open();
  const hostile = '<img src=x onerror=alert(1)>';
  await p.give(hostile, hostile);
  assert.ok(!p.status().includes('<img') && !p.status().includes('onerror'));
  assert.equal(p.document.querySelectorAll('img').length, 0);
});

test('7 workspaceDownload and workspaceFromFileText direct', () => {
  assert.deepEqual(workspaceDownload(emptyWorkspace()), { ok: false, sentence: EMPTY_SENTENCE });
  const built = elementFromForm((() => { let f = newForm(); for (const [n, v] of Object.entries({ id: 'demo.element', name: 'Demo', version: '0.1.0', publisherName: 'Synthetic', purpose: 'P.', setting: 'S.', population: 'Q.', rationale: 'R.', origin: 'O', basis: 'B' })) f = setText(f, n, v).form; for (const [n, v] of [['key', 'demoKey'], ['label', 'Demo label'], ['epistemic', ['absent']], ['sourceClasses', ['clinician-entered']]]) f = setField(f, 0, n, v).form; return f; })());
  assert.ok(built.ok, JSON.stringify(built));
  {
    const ws = putArtefact(emptyWorkspace(), built.artefact).workspace;
    const d = workspaceDownload(ws);
    assert.equal(d.text, saveWorkspace(ws));
    assert.equal(workspaceFromFileText(d.text).count, 1);
  }
  const secret = 'SECRET-CONTENT';
  for (const bad of [secret, 5, JSON.stringify({ format: secret, artefacts: [] })]) {
    const r = workspaceFromFileText(bad);
    assert.equal(r.ok, false);
    assert.ok(!r.sentence.includes(secret));
  }
});

test('8 index.html equals a fresh build', () => {
  assert.equal(buildApp(), html);
});
