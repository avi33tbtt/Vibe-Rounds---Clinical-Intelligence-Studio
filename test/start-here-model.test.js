// Row U4.1a: the pure "Start here" card model. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkCards, startCards } from '../src/start-here-model.js';
import { START_HERE } from '../src/start-here-data.js';

const card = (o = {}) => ({ id: 'a', title: 'Title', summary: 'Sentence.', section: 'editor', tour: 't1', ...o });
const cfg = (cards = [card()]) => ({ cards });

test('1 the Studio data is valid and holds the three personas in order', () => {
  assert.deepEqual(checkCards(START_HERE), { ok: true });
  assert.deepEqual(START_HERE.cards.map((c) => c.id), ['clinician', 'builder', 'reviewer']);
  assert.deepEqual(START_HERE.cards.map((c) => c.title), ['I record and read cases', 'I build pathways and rules', 'I review and publish']);
});

test('2 a card links to "#id" and a tour is ready only when its id is listed', () => {
  const r = startCards(cfg([card(), card({ id: 'b', section: null, tour: null })]), ['t1']);
  assert.deepEqual(r.cards.map((c) => [c.href, c.tour]), [['#editor', { id: 't1', ready: true }], [null, null]]);
  assert.equal(startCards(cfg(), []).cards[0].tour.ready, false);
  assert.equal(startCards(cfg(), 'x').cards[0].tour.ready, false);
  assert.equal(startCards(cfg(), [5, null]).cards[0].tour.ready, false);
});

test('3 bad data is refused with a sentence that names the card and never the text', () => {
  const bads = [null, {}, cfg([]), cfg(Array.from({ length: 7 }, (_, i) => card({ id: `c${i}` }))), cfg([card({ id: 'Bad Id' })]), cfg([card(), card()]),
    cfg([card({ title: '' })]), cfg([card({ summary: 'x'.repeat(221) })]), cfg([card({ section: 'javascript:alert(1)' })]), cfg([card({ section: '<img onerror=x>' })]), cfg([card({ tour: 'A b' })]), cfg([card({ tour: undefined })])];
  for (const b of bads) { const r = startCards(b); assert.equal(r.ok, false); assert.doesNotMatch(r.sentence, /javascript|onerror|Bad Id/); }
  assert.match(startCards(cfg([card(), card({ id: 'b', title: '' })])).sentence, /^Card 2 /);
});

test('4 control characters in text become spaces; the model is pure and the shipped text has no figures or advice', () => {
  assert.equal(startCards(cfg([card({ title: 'a\u0000b\nc' })])).cards[0].title, 'a b c');
  const code = readFileSync(new URL('../src/start-here-model.js', import.meta.url), 'utf8').split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
  assert.doesNotMatch(code, /^import\s|\bdocument\b|\bwindow\b|localStorage|sessionStorage|Date\.now|new Date|Math\.random|\bfetch\(/m);
  assert.doesNotMatch(JSON.stringify(START_HERE), /\d+\s?(mg|mmol|%)|should (give|start|stop)|recommend/i);
});
