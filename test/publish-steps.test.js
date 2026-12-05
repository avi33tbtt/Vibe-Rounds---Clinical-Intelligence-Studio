// Row U3.4e1: the three publish steps and the next-step sentence. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { publishSteps, STEP_STATES } from '../src/publish-steps.js';

const states = (r) => r.steps.map((s) => s.state);

test('1 nothing done yet: Check is current, the others wait, and the sentence says to start with Check', () => {
  const r = publishSteps();
  assert.deepEqual(r.steps.map((s) => `${s.id}:${s.label}`), ['check:Check', 'build:Build', 'download:Download']);
  assert.deepEqual(states(r), ['current', 'todo', 'todo']);
  assert.match(r.next, /^Start with Check/);
});

test('2 every state of the three inputs', () => {
  const cases = [
    [{ checked: true }, ['done', 'current', 'todo'], /Build the share package/],
    [{ checked: false }, ['blocked', 'todo', 'todo'], /found problems/],
    [{ checked: true, built: 'refused' }, ['done', 'blocked', 'todo'], /refused/],
    [{ checked: true, built: 'ok', fileCount: 3 }, ['done', 'done', 'current'], /Download the one file/],
    [{ checked: true, built: 'ok', fileCount: 0 }, ['done', 'done', 'todo'], /no new files/],
    [{ built: 'ok', fileCount: 2 }, ['todo', 'done', 'current'], /Download the one file/],
    [{ checked: false, built: 'refused' }, ['blocked', 'blocked', 'todo'], /refused/],
    [{ built: 'refused' }, ['todo', 'blocked', 'todo'], /refused/],
  ];
  for (const [input, want, re] of cases) { const r = publishSteps(input); assert.deepEqual(states(r), want, JSON.stringify(input)); assert.match(r.next, re, JSON.stringify(input)); }
});

test('3 hostile or odd inputs count as not done and never reach a sentence', () => {
  const evil = '<img src=x onerror=alert(1)>';
  for (const input of [{ checked: evil, built: evil, fileCount: evil }, { checked: 1, built: {}, fileCount: -4 }, { checked: [], built: 'OK', fileCount: 2.5 }, null, undefined, 'x']) {
    const r = publishSteps(input === 'x' || input === null ? undefined : input);
    assert.deepEqual(states(r), ['current', 'todo', 'todo']);
    assert.ok(!r.next.includes('<'));
  }
  assert.equal(publishSteps({ built: 'ok', fileCount: Infinity }).steps[2].state, 'todo');
});

test('4 every state used is in STEP_STATES, the result is frozen, and sentences hold no figure or advice', () => {
  const all = [undefined, { checked: true }, { checked: false }, { built: 'refused' }, { built: 'ok', fileCount: 1 }, { built: 'ok' }].map((i) => publishSteps(i));
  for (const r of all) {
    assert.ok(Object.isFrozen(r) && Object.isFrozen(r.steps) && r.steps.every(Object.isFrozen));
    for (const s of r.steps) assert.ok(STEP_STATES.includes(s.state));
    assert.ok(!/[0-9]/.test(r.next) && !/\b(should|treat|dose|prescribe|recommend)\b/i.test(r.next), r.next);
  }
});

test('5 the module is pure', () => {
  const src = readFileSync(new URL('../src/publish-steps.js', import.meta.url), 'utf8').replace(/^\/\/.*$/gm, '');
  assert.ok(!/\b(fetch|localStorage|sessionStorage|document|Date\.now|Math\.random|innerHTML|import)\b/.test(src));
});
