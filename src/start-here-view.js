// START HERE VIEW (row U4.1a): three cards, each with a link to a part of the page and a tour button when its tour is ready.
// Prototype. Synthetic data only. Not for clinical use. Text reaches the page only through the vendored DOM helper (textContent);
// a link is only ever "#id" from the model, so a string in the data cannot become a script link.
import { makeDom } from '../vendor/ccis/ccis-app-dom.js';
import { startCards } from './start-here-model.js';

// mountStartHere({ document, root, config, ready, onTour, quick? }) -> { ok } or { ok: false, sentence }.
// onTour(tourId) starts a tour. quick: { id, label } adds one button that starts a short look at the page itself.
export function mountStartHere({ document, root, config, ready = [], onTour, quick = null }) {
  const { el } = makeDom(document);
  const m = startCards(config, ready);
  if (!m.ok) { root.replaceChildren(el('p', m.sentence, 'muted')); return { ok: false, sentence: m.sentence }; }
  const details = el('details', undefined, 'start-here');
  details.setAttribute('open', '');
  details.append(el('summary', 'Start here'));
  const grid = el('div', undefined, 'start-here-cards');
  for (const c of m.cards) {
    const card = el('div', undefined, 'card');
    card.dataset.card = c.id;
    card.append(el('h3', c.title), el('p', c.summary));
    const row = el('div', undefined, 'actions');
    if (c.href !== null) { const a = el('a', 'Go to this part'); a.setAttribute('href', c.href); row.append(a); }
    if (c.tour !== null && c.tour.ready) {
      const b = el('button', 'Start the tour', 'primary');
      b.setAttribute('type', 'button');
      b.addEventListener('click', () => { if (typeof onTour === 'function') onTour(c.tour.id); });
      row.append(b);
    } else if (c.tour !== null) row.append(el('span', 'The tour is not ready yet.', 'muted'));
    card.append(row);
    grid.append(card);
  }
  details.append(grid);
  if (quick && typeof quick.id === 'string') {
    const b = el('button', String(quick.label ?? 'Take a quick look at this page'));
    b.setAttribute('type', 'button');
    b.addEventListener('click', () => { if (typeof onTour === 'function') onTour(quick.id); });
    details.append(el('div', undefined, 'actions'));
    details.lastChild.append(b);
  }
  root.replaceChildren(details);
  return { ok: true };
}
