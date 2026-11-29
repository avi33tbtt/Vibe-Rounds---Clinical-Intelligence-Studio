// Studio page entry (row F7): mounts the catalogue view. Prototype. Synthetic data only. Not for clinical use.
// Nothing is stored in the browser. `current` is the loaded catalogue in memory only (F8 reads it); null until a market loads.
import { mountCatalogueView, READY } from './catalogue-view.js';

let current = null;
const status = document.getElementById('status');
const root = document.getElementById('catalogue');
if (!root) {
  if (status) status.textContent = 'The catalogue could not start: its place on the page is missing.';
} else {
  mountCatalogueView({
    document,
    root,
    onState: (state) => {
      current = state.catalogue ?? null;
      if (status) status.textContent = state.message;
    },
  });
  if (status) status.textContent = READY;
}
export const currentCatalogue = () => current;
