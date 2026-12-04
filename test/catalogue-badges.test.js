// Row U3.4a1: status badges and plain type labels. Node only. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { statusBadge, typeLabel, MAX_SHOWN } from '../src/catalogue-badges.js';
import { parseGlossary } from '../src/glossary.js';
import { PUBLISHABLE_TYPES } from '../vendor/ccis/ccis-market.js';

const g = parseGlossary(JSON.parse(readFileSync(new URL('../glossary.json', import.meta.url), 'utf8')));

test('1. every known status has an icon, a word and a style class', () => {
  for (const s of ['published', 'draft', 'deprecated', 'rejected', 'withdrawn']) {
    const b = statusBadge(s);
    assert.ok(b.icon.length > 0 && b.word.length > 0 && b.cls.startsWith('badge'), s);
  }
  assert.equal(statusBadge('Published').word, 'Published'); // case does not matter
  assert.equal(statusBadge('published', true).word, 'Deprecated'); // the deprecated flag wins
});

test('2. an unknown status is shown as stored, never guessed', () => {
  assert.deepEqual(statusBadge('candidate'), { word: 'candidate', icon: '?', cls: 'badge' });
  assert.equal(statusBadge(undefined).word, 'Unknown');
  assert.equal(statusBadge('x'.repeat(100)).word.length, MAX_SHOWN);
  assert.equal(statusBadge('__proto__').icon, '?');
});

test('3. every publishable type has a plain label and keeps its id', () => {
  for (const t of PUBLISHABLE_TYPES) {
    const r = typeLabel(t, g);
    assert.equal(r.id, t);
    assert.ok(r.label.length > 0);
  }
  assert.equal(typeLabel('contextual-element', g).label, 'question set');
  assert.equal(typeLabel('analytics-package', g).label, 'analysis');
  assert.equal(typeLabel('rule-pack', g).label, 'record checks');
  assert.equal(typeLabel('pathway', g).label, 'pathway');
  assert.equal(typeLabel('rule-pack').label, 'rule-pack'); // no glossary: the id
  assert.equal(typeLabel('other', g).label, 'other');
});

test('4. hostile text stays text and is cut', () => {
  const evil = '<img src=x onerror=alert(1)>\u0000\n' + 'y'.repeat(80);
  for (const r of [statusBadge(evil), typeLabel(evil, g)]) {
    const s = JSON.stringify(r);
    assert.ok(!s.includes('\u0000') && !s.includes('\\n'));
  }
  assert.ok(statusBadge(evil).word.length <= MAX_SHOWN);
  assert.ok(typeLabel(evil, g).label.length <= MAX_SHOWN);
});

test('5. the module is pure', () => {
  const src = readFileSync(new URL('../src/catalogue-badges.js', import.meta.url), 'utf8');
  assert.ok(!/\b(fetch|localStorage|sessionStorage|Date\.now|Math\.random|document|innerHTML)\b/.test(src));
  assert.deepEqual([...src.matchAll(/^import .* from '(.*)';$/gm)].map((m) => m[1]), ['./glossary.js']);
});
