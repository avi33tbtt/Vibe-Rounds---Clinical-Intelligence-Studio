// Row U4.9: the task guides in docs/guides/. Prototype. Synthetic data only. Not for clinical use.
// Checks what can be checked without a person: banner, draft mark, one-screen length, links that resolve, no advice words, and the seven result status labels.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';

const DIR = 'docs/guides';
const GUIDES = ['record-a-case.md', 'apply-a-pathway.md', 'why-needs-data.md', 'build-a-pathway.md', 'test-a-record-check.md', 'publish-to-the-shared-library.md', 'review-a-package.md', 'reset-the-demo.md', 'run-does-nothing.md']; // U4.9a, b and c
const ALL = [...GUIDES, 'how-the-pieces-fit.md']; // U4.10: the one-page overview is not an "I want to" guide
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
  for (const f of ALL) assert.doesNotMatch(text(f), /\b(dose|dosage|mg|prescribe|recommend|should treat|diagnos\w*|TODO|TBD|lorem)\b/i, f);
});

test('every relative link points at a file that exists, and the index lists every guide', () => {
  const index = text('README.md');
  for (const f of [...ALL, 'README.md']) {
    for (const m of text(f).matchAll(/\]\(([^)#]+\.md)\)/g)) assert.ok(existsSync(join(DIR, dirname(m[1]) === '.' ? '' : '', m[1])), `${f} links to missing ${m[1]}`);
  }
  for (const f of ALL) assert.ok(index.includes(`](${f})`), `README does not list ${f}`);
});

test('the result guide names all seven status labels', () => {
  const t = text('why-needs-data.md');
  for (const label of ['Documented', 'Needs data', 'Cannot be given', 'Conflict', 'Does not apply', 'Setting off', 'Unreadable']) assert.ok(t.includes(`**${label}**`), label);
});

test('U4.10: the overview names the four steps in order, fits one screen, and uses no architecture words', () => {
  const t = text('how-the-pieces-fit.md');
  assert.ok(t.includes(BANNER) && t.includes('draft-unreviewed'));
  assert.ok(t.split('\n').length <= 40);
  const at = ['**Write', '**Share', '**Use', '**Understand'].map((w) => t.indexOf(w));
  assert.ok(at.every((n) => n > 0) && at.every((n, i) => i === 0 || n > at[i - 1]), 'the four steps are missing or out of order');
  assert.doesNotMatch(t, /\b(API|endpoint|schema|JSON|checksum|envelope|bundle|artefact|artifact|FHIR|payload|repo|pull request|marketplace)\b/i);
});

test('U4.11: the primer defines every building block, names the DM and CKD example, and gives no advice or architecture words', () => {
  const t = readFileSync('docs/INFORMATICS-PRIMER.md', 'utf8');
  assert.ok(t.includes(BANNER) && t.includes('draft-unreviewed'));
  for (const w of ['Question set (element)', 'Clinical item (concept)', 'Who defines this question (concept owner)', 'Pathway', 'Record checks (rule pack)', 'Analysis (analytics package)', 'Why two pathways share one question']) assert.ok(t.includes(`**${w}.**`), w);
  for (const w of ['DM + CKD', 'dm.glycaemic-monitoring', 'ckd.kidney-function', 'core.vitals']) assert.ok(t.includes(w), w);
  assert.doesNotMatch(t, /\b(dose|dosage|mg|prescribe|recommend|TODO|TBD|lorem|payload|endpoint|schema)\b/i);
  assert.ok(t.includes('guides/how-the-pieces-fit.md') && existsSync('docs/guides/how-the-pieces-fit.md'));
  assert.ok(readFileSync(join(DIR, 'README.md'), 'utf8').includes('INFORMATICS-PRIMER.md'));
});

test('U4.12: every quoted message on the troubleshooting page is the exact sentence of that code in plain-errors.json', () => {
  const t = readFileSync('docs/TROUBLESHOOTING.md', 'utf8');
  assert.ok(t.includes(BANNER) && t.includes('draft-unreviewed'));
  const by = new Map(JSON.parse(readFileSync('plain-errors.json', 'utf8')).entries.map((e) => [e.code, e]));
  const found = [...t.matchAll(/"([^"]+)" \*\(([A-Z0-9-]+)\)\*/g)];
  assert.ok(found.length >= 6, 'expected at least six coded messages');
  for (const [, sentence, code] of found) {
    assert.ok(by.has(code), `${code} is not a known code`);
    assert.equal(sentence, by.get(code).what, `${code}: the page does not quote the shared message`);
    const after = t.slice(t.indexOf(`*(${code})*`)); // the next line must carry that entry's "next" sentence
    assert.ok(after.includes(by.get(code).next.replace(/\.$/, '')), `${code}: the advice differs from the shared message`);
  }
  assert.ok(t.includes('guides/run-does-nothing.md') && existsSync('docs/guides/run-does-nothing.md'));
  assert.doesNotMatch(t, /\b(dose|dosage|prescribe|recommend|TODO|TBD|lorem)\b/i);
});

// Row U5.2: the user-testing scripts and quiz.
test('U5.2 user testing: banner, draft mark, six task cards, five quiz questions with answers, success targets, no advice words', () => {
  const t = readFileSync('docs/USER-TESTING.md', 'utf8');
  assert.ok(t.includes(BANNER) && t.includes('draft-unreviewed'));
  for (const id of ['C1', 'C2', 'C3', 'I1', 'I2', 'I3']) assert.match(t, new RegExp(`\\*\\*${id}\\. .*\\(limit \\d+ minutes\\)`), id);
  const quiz = t.split('## Part C')[1].split('## Part D')[0];
  assert.equal((quiz.match(/^\d\. \*\*/gm) ?? []).length, 5);
  assert.equal((quiz.match(/\*Answer:\*/g) ?? []).length, 5);
  assert.match(t, /5 of 6 people/);
  assert.doesNotMatch(t, /\b(dose|dosage|mg|prescribe|recommend|should treat|diagnos\w*|TODO|TBD|lorem)\b/i);
  const cards = t.split('## Part B')[1].split('## Part C')[0];
  const spoken = cards.split('\n').filter((l) => /^\*\*[CI]\d\./.test(l)).map((l) => l.slice(l.indexOf('"'))).join(' ');
  assert.ok(spoken.length > 200);
  assert.doesNotMatch(spoken, /\b(button|tab|Import|Acknowledge|Before you run|Patients|Studio)\b/, 'the spoken part names a control');
});
