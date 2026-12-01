// Row U2.3a: the glossary data file and its lookup. Node only. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseGlossary, lookup, describe, cleanText, normalise, FORMAT, MAX_TEXT } from '../src/glossary.js';

const rd = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const raw = JSON.parse(rd('glossary.json'));
const g = parseGlossary(raw);
const entry = (o = {}) => ({ term: 'a', aliases: [], plain: 'b', meaning: 'm', example: 'e', seeAlso: [], keepInAdvanced: false, ...o });
const file = (...entries) => ({ format: FORMAT, status: 'draft-unreviewed', entries });

test('1 the shipped file parses, is marked draft, is sorted and is written in canonical form (a byte copy stays comparable)', () => {
  assert.equal(g.errors, undefined, JSON.stringify(g.errors));
  assert.equal(g.status, 'draft-unreviewed');
  const terms = g.entries.map((e) => e.term);
  assert.deepEqual(terms, [...terms].sort());
  assert.equal(rd('glossary.json'), `${JSON.stringify(raw, null, 2)}\n`);
});

test('2 every row of Appendix A is in the glossary with the same plain name and meaning', () => {
  const plan = rd('INTEGRATION_UX_PLAN.md');
  const rows = plan.slice(plan.indexOf('## Appendix A')).split('## Appendix B')[0].split('\n')
    .filter((l) => l.startsWith('| ') && !l.startsWith('| Today') && !l.startsWith('|---'))
    .map((l) => l.split('|').slice(1, 4).map((c) => c.trim()));
  assert.equal(rows.length, 17);
  for (const [today, proposed, meaning] of rows) {
    const e = g.entries.filter((x) => today.toLowerCase().includes(x.term)).sort((a, b) => b.term.length - a.term.length)[0]; // longest term: "concept ownership" over "concept"
    assert.ok(e, `no entry for "${today}"`);
    assert.equal(e.plain, proposed.match(/\*\*(.+?)\*\*/)[1], today);
    assert.equal(e.meaning, meaning, today);
  }
  assert.equal(g.entries.length, rows.length, 'one entry per Appendix A row, no extras');
});

test('3 lookup finds a term, an alias or a plain name; case, hyphens and spaces do not matter; nothing is guessed', () => {
  assert.equal(lookup(g, 'Artifact').term, 'artefact');
  assert.equal(lookup(g, 'rule-pack').plain, 'record checks');
  assert.equal(lookup(g, '  Case   Snapshot ').term, 'context envelope');
  assert.equal(lookup(g, 'parameter-not-enabled').plain, 'needs a local setting');
  for (const bad of ['', '   ', 'no such term', '__proto__', 'constructor', 'toString', null, undefined, 7, {}]) assert.equal(lookup(g, bad), undefined, String(bad));
  assert.equal(lookup(null, 'pin'), undefined);
  assert.equal(normalise('A-b  C'), 'a b c');
});

test('4 describe gives plain strings, and "see also" is shown by plain name', () => {
  const d = describe(g, 'concept ownership');
  assert.deepEqual(Object.keys(d), ['title', 'term', 'meaning', 'example', 'seeAlso', 'keepInAdvanced']);
  assert.equal(d.title, 'who defines this question');
  assert.deepEqual(d.seeAlso, ['clinical item', 'question set']);
  assert.equal(describe(g, 'element').keepInAdvanced, true);
  assert.equal(describe(g, 'nothing'), undefined);
});

test('5 a file with a wrong shape is refused, with a reason for each fault', () => {
  const bad = (f, re) => { const r = parseGlossary(f); assert.ok(r.errors, 'should be refused'); assert.match(r.errors.join('|'), re); };
  bad(null, /format/);
  bad({ format: 'x', entries: [] }, /format/);
  bad({ format: FORMAT, entries: [] }, /non-empty/);
  bad(file(entry({ term: '' })), /term must be non-empty/);
  bad(file(entry(), entry()), /appears twice/);
  bad(file(entry({ seeAlso: ['zzz'] })), /not a term/);
  bad(file(entry({ term: 'x', plain: 'same' }), entry({ term: 'y', plain: 'Same' })), /belongs to both/);
  bad(file(entry({ keepInAdvanced: 'yes' })), /true or false/);
  bad(file(entry({ aliases: [3] })), /list of text/);
});

test('6 hostile text: markup stays inert text, control characters become spaces, long text is cut, odd keys do nothing', () => {
  const img = '<img src=x onerror=alert(1)>';
  const r = parseGlossary(file(entry({ term: '__proto__', plain: img, meaning: `a\u0000b\u202e${'x'.repeat(500)}`, example: '{{CSP}} $& \n tab\t' })));
  assert.equal(r.errors, undefined);
  const e = r.entries[0];
  assert.equal(e.plain, img);
  assert.ok(e.meaning.startsWith('a b'));
  assert.equal(e.meaning.length, MAX_TEXT + 3);
  assert.equal(e.example, '{{CSP}} $& tab');
  assert.equal(lookup(r, '__proto__').plain, img);
  assert.equal(lookup(r, 'constructor'), undefined);
  assert.equal({}.polluted, undefined);
  assert.equal(cleanText({ toString: () => 'x' }), '');
  assert.throws(() => { e.plain = 'x'; if (e.plain === 'x') throw new Error('mutable'); }, /mutable|read only|Cannot assign/);
});

test('7 the shipped text is plain: no markup characters, no control characters, no figures, no treatment words', () => {
  for (const e of g.entries) {
    for (const t of [e.term, ...e.aliases, e.plain, e.meaning, e.example]) {
      assert.doesNotMatch(t, /[<>&\u0000-\u001f]/, `${e.term}: ${t}`);
      assert.doesNotMatch(t, /\b(?:dose|doses|dosing|mg|mmol|prescribe|prescribed|treat|treatment should|recommend|recommended)\b/i, `${e.term}: ${t}`);
    }
    for (const t of [e.plain, e.meaning, e.example]) assert.doesNotMatch(t, /\d/, `${e.term}: ${t}`); // the alias "sha-256" is a name, not a figure
    assert.ok(e.meaning.length <= 120 && e.example.length <= 140, e.term);
  }
});

test('8 the module is pure: no imports, no DOM, storage, network or clock', () => {
  const src = rd('src/glossary.js').split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
  assert.doesNotMatch(src, /^\s*import\s|\brequire\(|\bdocument\b|\bwindow\b|\bfetch\(|localStorage|sessionStorage|Date\.now|new Date|Math\.random/m);
});
