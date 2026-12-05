// Rows U4.5a and U4.5b: the Studio builder tour is valid, every target is on the built page, and it runs from the Start here card.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import jsdom from 'jsdom';
import { checkTour } from '../src/tour-model.js';
import { BUILDER_TOUR } from '../src/builder-tour.js';
import { START_HERE } from '../src/start-here-data.js';
const { JSDOM } = jsdom;
const html = () => readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('1. the tour is valid with eight steps, the id the builder card names, and no advice or old jargon', () => {
  assert.deepEqual(checkTour(BUILDER_TOUR), { ok: true });
  assert.equal(BUILDER_TOUR.steps.length, 8);
  assert.equal(BUILDER_TOUR.id, START_HERE.cards.find((c) => c.id === 'builder').tour);
  const all = BUILDER_TOUR.steps.map((s) => s.text).join(' ');
  assert.doesNotMatch(all, /\b(market|marketplace|concept|element|envelope|artefact|checksum|workspace|bundle)\b/i);
  assert.doesNotMatch(all, /\d|\b(dose|mg|recommend|diagnos|should treat)/i);
});

test('2. every target is on the built page', () => {
  const d = new JSDOM(html(), { runScripts: 'dangerously' }).window.document;
  for (const s of BUILDER_TOUR.steps) assert.ok(d.querySelector(s.target), `${s.id}: ${s.target}`);
});

test('3. on the built page the builder card has a tour button; it walks all eight steps, then Done closes it ', () => {
  const dom = new JSDOM(html(), { runScripts: 'dangerously' });
  const { document } = dom.window;
  const btn = document.querySelector('[data-card=builder] button');
  assert.ok(btn && btn.textContent === 'Start the tour');
  assert.equal(document.querySelector('[data-card=reviewer] button'), null);
  btn.click();
  const next = () => document.querySelectorAll('.vr-tour button')[1];
  for (let i = 1; i <= 8; i++) { assert.equal(document.querySelector('.vr-tour-step').textContent, `Step ${i} of 8`); if (i < 8) next().click(); }
  assert.equal(next().textContent, 'Done');
  next().click();
  assert.equal(document.querySelector('.vr-tour'), null);
});
