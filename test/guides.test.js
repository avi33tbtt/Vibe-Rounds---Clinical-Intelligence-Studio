// Row U4.9: the task guides in docs/guides/. Prototype. Synthetic data only. Not for clinical use.
// Checks what can be checked without a person: banner, draft mark, one-screen length, links that resolve, no advice words, and the seven result status labels.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';

const DIR = 'docs/guides';
const GUIDES = ['record-a-case.md', 'apply-a-pathway.md', 'why-needs-data.md', 'build-a-pathway.md', 'test-a-record-check.md', 'publish-to-the-shared-library.md']; // U4.9a and b; c adds its own here
const BANNER = 'Prototype. Synthetic data only. Not for clinical use.';
const text = (f) => readFileSync(join(DIR, f), 'utf8');

test('each guide has the banner, the draft mark, a "I want to" title and fits one screen (40 lines)', () => {
  for (const f of GUIDES) {
    const t = text(f);
    assert.ok(t.includes(BANNER), f);
    assert.ok(t.includes('draft-unreviewed'), f);
    assert.match(t.split('\n')[0], /^# I want to /, f);
    assert.ok(t.split('\n').length <= 40, `${f} is longer than one screen`);
  }
});

test('no advice or dosing words, and no placeholder text', () => {
  for (const f of GUIDES) assert.doesNotMatch(text(f), /\b(dose|dosage|mg|prescribe|recommend|should treat|diagnos\w*|TODO|TBD|lorem)\b/i, f);
});

test('every relative link points at a file that exists, and the index lists every guide', () => {
  const index = text('README.md');
  for (const f of [...GUIDES, 'README.md']) {
    for (const m of text(f).matchAll(/\]\(([^)#]+\.md)\)/g)) assert.ok(existsSync(join(DIR, dirname(m[1]) === '.' ? '' : '', m[1])), `${f} links to missing ${m[1]}`);
  }
  for (const f of GUIDES) assert.ok(index.includes(`](${f})`), `README does not list ${f}`);
});

test('the result guide names all seven status labels', () => {
  const t = text('why-needs-data.md');
  for (const label of ['Documented', 'Needs data', 'Cannot be given', 'Conflict', 'Does not apply', 'Setting off', 'Unreadable']) assert.ok(t.includes(`**${label}**`), label);
});
