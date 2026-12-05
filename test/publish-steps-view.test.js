// Row U3.4e2: the 3-step strip on the publish screen (jsdom). Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { renderPublishSteps } from '../src/publish-steps-view.js';
import { mountPublish } from '../src/publish-mount.js';
import { emptyWorkspace } from '../src/workspace.js';
import { loadCatalogue } from '../src/catalogue.js';

const doc = () => new JSDOM('<!doctype html><div id="r"></div>').window.document;
const items = (root) => [...root.querySelectorAll('li')].map((li) => li.textContent);

test('1 the strip shows three steps, each with an icon and a word', () => {
  const d = doc();
  const n = renderPublishSteps(d, {});
  assert.deepEqual(items(n), ['Check → Next', 'Build ○ To do', 'Download ○ To do']);
  assert.equal(n.querySelector('[aria-current="step"]').dataset.step, 'check');
  assert.match(n.textContent, /Start with Check/);
});

test('2 states: passed check, refused build, built with files', () => {
  const d = doc();
  assert.deepEqual(items(renderPublishSteps(d, { checked: true })), ['Check ✓ Done', 'Build → Next', 'Download ○ To do']);
  assert.deepEqual(items(renderPublishSteps(d, { checked: false, built: 'refused' })), ['Check ! Stopped', 'Build ! Stopped', 'Download ○ To do']);
  assert.deepEqual(items(renderPublishSteps(d, { checked: true, built: 'ok', fileCount: 3 })), ['Check ✓ Done', 'Build ✓ Done', 'Download → Next']);
});

test('3 hostile state values stay text and count as not done', () => {
  const d = doc();
  const n = renderPublishSteps(d, { checked: '<img onerror=x>', built: '<b>', fileCount: '<i>' });
  assert.equal(n.querySelector('img, b, i, script'), null);
  assert.deepEqual(items(n)[0], 'Check → Next');
});

test('4 on the publish screen the strip is there before a click, and an empty build updates it', () => {
  const d = doc();
  const root = d.getElementById('r');
  const cat = loadCatalogue([]);
  mountPublish({ document: d, root, getCatalogue: () => (cat.ok ? cat.catalogue : null), getWorkspace: () => emptyWorkspace(), say: () => {}, download: () => {} });
  assert.match(root.textContent, /Start with Check/);
  const btn = [...root.querySelectorAll('button')].find((b) => b.textContent === 'Build share package');
  btn.click();
  assert.equal(root.querySelectorAll('li[data-step]').length, 3);
  assert.doesNotMatch(root.textContent, /Start with Check/);
});
