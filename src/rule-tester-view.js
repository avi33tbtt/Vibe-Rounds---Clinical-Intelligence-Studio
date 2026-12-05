// RULE TESTER VIEW (row F25b): pick a synthetic sample context, type the time of the test, run, read the trace and the prompts. Not
// wired into index.html (F26 does that). Prototype. Synthetic data only. Not for clinical use.
//
// The view edits no form, writes no test, enables no parameter and stores nothing (rules 3, 4). Files and messages are untrusted: text
// reaches the page only through textContent or a control's .value (vendored ccis-app-dom.js). The time is typed, never read from a clock.
import { makeDom } from '../vendor/ccis/ccis-app-dom.js';
import { runRuleTest } from './rule-tester.js';

export const MAX_SAMPLE_CHARS = 1_000_000;
export const TESTER_SENTENCES = Object.freeze({
  tooLarge: 'The sample file is too large.',
  notJson: 'The sample file is not JSON.',
  notObject: 'The sample file is not a context object.',
  read: 'The sample file could not be read.',
  pick: 'Pick a sample first.',
  prompt: 'A prompt is shown, never acted on.',
  sample: 'Sample data only. Nothing is stored.',
});
// Outcome to icon + word + style (display only; an outcome we do not know is shown as stored, never guessed).
const OUTCOMES = {
  fired: { word: 'Fired', icon: '!', cls: 'badge badge-warn' },
  'did-not-fire': { word: 'Did not fire', icon: '\u2713', cls: 'badge badge-ok' },
  'not-evaluated': { word: 'Not evaluated', icon: '\u2013', cls: 'badge badge-info' },
};
export const outcomeBadge = (o) => (Object.hasOwn(OUTCOMES, o) ? { ...OUTCOMES[o] } : { word: String(o).replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ').slice(0, 40) || 'Unknown', icon: '?', cls: 'badge' });
const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

export function parseSample(text) {
  if (typeof text !== 'string') return { ok: false, sentence: TESTER_SENTENCES.read };
  if (text.length > MAX_SAMPLE_CHARS) return { ok: false, sentence: TESTER_SENTENCES.tooLarge };
  let context;
  try { context = JSON.parse(text); } catch { return { ok: false, sentence: TESTER_SENTENCES.notJson }; }
  return isObj(context) ? { ok: true, context } : { ok: false, sentence: TESTER_SENTENCES.notObject };
}

export function mountRuleTester({ document, root, getForm, run = runRuleTest }) {
  const { el } = makeDom(document);
  for (const old of root.querySelectorAll('[data-rule-tester]')) old.remove();
  const area = el('div');
  area.setAttribute('data-rule-tester', 'true');
  const file = el('input'); file.type = 'file';
  const when = el('input'); when.type = 'text';
  const go = el('button', 'Run'); go.type = 'button';
  const out = el('div');
  const label = (title, node) => { const l = el('label', `${title}: `); l.append(node); return l; };
  area.append(label('Sample context, a ccis-context/1 JSON file', file), el('br'), label('Time of the test, for example 2026-01-31T00:00:00Z', when), el('br'), go,
    el('p', TESTER_SENTENCES.prompt, 'muted'), el('p', TESTER_SENTENCES.sample, 'muted'), out);
  root.append(area);

  let context = null;
  let ticket = 0;
  const say = (sentence) => out.replaceChildren(el('p', sentence, 'error'));

  file.addEventListener('change', async () => {
    const mine = ++ticket;
    context = null;
    const f = (file.files ?? [])[0];
    if (!f) return;
    let r;
    try { r = parseSample(await f.text()); } catch { r = { ok: false, sentence: TESTER_SENTENCES.read }; }
    if (mine !== ticket) return; // a newer pick or clear came first
    if (r.ok) context = r.context; else say(r.sentence);
  });

  go.addEventListener('click', () => {
    if (context === null) { say(TESTER_SENTENCES.pick); return; }
    const r = run({ form: getForm(), context, asOf: when.value });
    if (!r.ok) { say(r.sentence); return; }
    const list = el('ul', undefined, 'results');
    for (const row of r.rows) {
      const b = outcomeBadge(row.outcome);
      const li = el('li');
      li.append(el('span', `${b.icon} ${b.word}`, b.cls), el('strong', ` ${row.rule} `));
      if (row.outcome === 'fired') li.append(el('span', `${row.severity}: ${row.message} (${row.recordRefs.join(', ')})`));
      list.append(li);
    }
    out.replaceChildren(el('p', `Record checks fingerprint ${r.packChecksum} at ${r.asOf}`), list, el('p', `Prompts: ${r.prompts.length}`));
  });

  return {
    setEnabled: (on) => { for (const c of [file, when, go]) c.disabled = !on; },
    clear: () => { ticket += 1; context = null; file.value = ''; out.replaceChildren(); },
  };
}
