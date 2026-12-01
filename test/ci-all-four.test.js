// Task U1.9: the nightly all-four job stays report only and stays tied to scripts/all-four-pins.json.
// Pure: reads two files. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const wf = readFileSync(new URL('../.github/workflows/all-four.yml', import.meta.url), 'utf8');
const pins = JSON.parse(readFileSync(new URL('../scripts/all-four-pins.json', import.meta.url), 'utf8'));

test('1 the pins file names ccis, emr and marketplace as 40 hex characters', () => {
  for (const k of ['ccis', 'emr', 'marketplace']) assert.match(pins[k], /^[0-9a-f]{40}$/, k);
});

test('2 the job runs nightly and on demand only: never on push or pull request, so it cannot block', () => {
  assert.match(wf, /^\s*schedule:/m);
  assert.match(wf, /^\s*workflow_dispatch:/m);
  assert.doesNotMatch(wf, /^\s*(push|pull_request):/m);
});

test('3 it reads the commits from the pins file and types none of its own', () => {
  assert.match(wf, /scripts\/all-four-pins\.json/);
  assert.doesNotMatch(wf, /\b[0-9a-f]{40}\b/);
  for (const k of ['ccis', 'emr', 'marketplace']) assert.match(wf, new RegExp(`ref:\\s*\\$\\{\\{\\s*steps\\.pins\\.outputs\\.${k}\\s*\\}\\}`));
});

test('4 it checks out all four repos side by side, sets up the stack, and runs the end-to-end script', () => {
  for (const r of ['Vibe-Rounds---CCIS', 'Vibe-Rounds---EMR-Enhancer-App', 'Vibe-Rounds---Marketplace']) assert.ok(wf.includes(`repository: avi33tbtt/${r}`), r);
  assert.match(wf, /scripts\/stack\.js setup --no-start/);
  assert.match(wf, /scripts\/e2e\.js/);
  assert.match(wf, /upload-artifact/);
});
