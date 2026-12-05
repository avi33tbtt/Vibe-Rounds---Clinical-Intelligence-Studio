// Studio page shell (plan row U3.2a): the Studio settings for the shared shell, and the view that draws it. Prototype. Synthetic data only. Not for clinical use.
// The settings point at the section ids of src/studio-app.template.html. The banner is not drawn here; it stays in the template.
import { makeDom } from '../vendor/ccis/ccis-app-dom.js';
import { shellModel, stepIdFromHash } from './shell-model.js';

export const STUDIO_SHELL = Object.freeze({
  appName: 'Clinical Intelligence Studio',
  steps: [
    { id: 'catalogue', label: 'Catalogue' },
    { id: 'editor', label: 'Question sets' },
    { id: 'composer', label: 'Pathway' },
    { id: 'composition', label: 'Pathway results' },
    { id: 'rules', label: 'Record checks' },
    { id: 'publish', label: 'Share' },
  ],
  help: {
    title: 'Help',
    lines: [
      'Work through the steps in order. Each step is a section further down this page.',
      'This page works on files on this device only. Nothing is kept in the browser, so use Save work file to keep your work.',
      'A short demo tour is below. More guided tours are planned.',
    ],
    target: null,
  },
});

// Draws the step bar and the Help button into two empty places and keeps "where am I" in step with the link last used.
// `onTour` (optional): a function that starts the demo tour; with it the Help text gets a button.
export function mountShell({ document, stepsRoot, helpRoot, config = STUDIO_SHELL, view = document.defaultView, onTour = null }) {
  const { el, text } = makeDom(document);
  const first = shellModel(config);
  if (!first.ok) { stepsRoot.textContent = first.sentence; return { ok: false, sentence: first.sentence }; }
  const draw = (currentId) => {
    const m = shellModel(config, currentId);
    const list = el('ul');
    for (const s of m.steps) {
      const a = el('a');
      a.setAttribute('href', s.href); // a fixed "#id" checked by shell-model.js
      a.append(el('span', `${s.number}`, 'vr-step-no'), text(` ${s.label}`));
      if (s.current) a.setAttribute('aria-current', 'step');
      const li = el('li');
      li.append(a);
      list.append(li);
    }
    stepsRoot.replaceChildren(list);
    return m;
  };
  let model = draw();
  const details = el('details', undefined, 'vr-help');
  const body = el('div');
  body.append(...model.help.lines.map((l) => el('p', l)));
  if (typeof onTour === 'function') { const b = el('button', 'Start the demo tour'); b.setAttribute('type', 'button'); b.addEventListener('click', () => { details.removeAttribute('open'); onTour(); }); body.append(b); }
  details.append(el('summary', model.help.title), body);
  helpRoot.replaceChildren(details);
  const follow = (hash) => { const id = stepIdFromHash(config, hash); if (id !== null) model = draw(id); };
  stepsRoot.addEventListener('click', (e) => { const a = e.target.closest ? e.target.closest('a') : null; if (a) follow(a.getAttribute('href')); });
  if (view) view.addEventListener('hashchange', () => follow(view.location.hash));
  follow(view?.location?.hash);
  return { ok: true, current: () => model.current };
}
