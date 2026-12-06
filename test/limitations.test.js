// Row U6 gate (limitations pages): the Studio page keeps its banner, names the new screens and tutorials section, and no longer says the end-to-end path was not run or that PUBLISHING.md is out of date.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const t = readFileSync('docs/LIMITATIONS.md', 'utf8');
test('Studio LIMITATIONS: banner, new section, and the two stale lines are gone', () => {
  assert.ok(t.includes('Prototype. Synthetic data only. Not for clinical use.'));
  assert.match(t, /## Screens, tutorials and testing/);
  assert.match(t, /draft-unreviewed/);
  assert.doesNotMatch(t, /is not run yet \(rows G1 to G3/);
  assert.doesNotMatch(t, /still out of date/);
  assert.doesNotMatch(t, /\b(dose|dosage|recommend|should treat)\b/i);
});
