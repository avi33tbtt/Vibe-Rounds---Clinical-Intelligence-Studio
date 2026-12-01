// Task U1.8: CI compares the vendored CCIS files with CCIS at the commit in vendor/ccis/PIN.json.
// Pure: reads .github/workflows/ci.yml only. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const ci = readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8');

test('1 CI reads the commit from vendor/ccis/PIN.json and types no commit of its own', () => {
  assert.match(ci, /vendor\/ccis\/PIN\.json/);
  assert.doesNotMatch(ci, /\b[0-9a-f]{40}\b/);
});

test('2 CI checks CCIS out at that commit and runs vendor-ccis.test.js with CCIS_CHECKOUT set', () => {
  assert.match(ci, /repository:\s*avi33tbtt\/Vibe-Rounds---CCIS/);
  assert.match(ci, /ref:\s*\$\{\{\s*steps\.ccis_pin\.outputs\.sha\s*\}\}/);
  assert.match(ci, /CCIS_CHECKOUT=.*node --test test\/vendor-ccis\.test\.js/);
});

test('3 the CCIS copy is moved out of the workspace, so `node --test` never runs CCIS\'s own tests', () => {
  assert.match(ci, /mv _ccis "\$RUNNER_TEMP\//);
  const plain = ci.indexOf('run: npm test');
  assert.ok(plain > 0 && plain < ci.indexOf('path: _ccis'), 'npm test must run before the checkout');
});
