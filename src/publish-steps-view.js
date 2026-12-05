// PUBLISH STEPS VIEW (row U3.4e2): draws the three steps from `publishSteps` (U3.4e1) and the one next-step sentence.
// Prototype. Synthetic data only. Not for clinical use. Display only: it holds no button and changes no result or file.
// Text reaches the page only through the vendored DOM helper (textContent). Each step shows icon + word, never colour alone.
import { makeDom } from '../vendor/ccis/ccis-app-dom.js';
import { publishSteps } from './publish-steps.js';

const LOOK = Object.freeze({
  todo: { icon: '○', word: 'To do', cls: 'badge' },
  current: { icon: '→', word: 'Next', cls: 'badge badge-info' },
  done: { icon: '✓', word: 'Done', cls: 'badge badge-ok' },
  blocked: { icon: '!', word: 'Stopped', cls: 'badge badge-bad' },
});

export function renderPublishSteps(document, state) {
  const { el } = makeDom(document);
  const { steps, next } = publishSteps(state);
  const root = el('div', undefined, 'card');
  root.setAttribute('aria-label', 'Share steps');
  const ul = el('ul', undefined, 'ordered');
  for (const s of steps) {
    const look = LOOK[s.state] ?? LOOK.todo;
    const li = el('li', `${s.label} `);
    li.dataset.step = s.id;
    if (s.state === 'current') li.setAttribute('aria-current', 'step');
    li.append(el('span', `${look.icon} ${look.word}`, look.cls));
    ul.append(li);
  }
  const p = el('p', next);
  p.setAttribute('aria-live', 'polite');
  root.append(ul, p);
  return root;
}
