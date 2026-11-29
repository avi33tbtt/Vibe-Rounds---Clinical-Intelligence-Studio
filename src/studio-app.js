// Entry stub (row F3). Prototype. Synthetic data only. Not for clinical use.
// Writes fixed strings only; nothing is stored in the browser. F7 replaces this with the catalogue wiring.
import { checksumOf } from '../vendor/ccis/ccis-compile.js';

const status = document.getElementById('status');
if (status) status.textContent = `No screens yet. Checksum self-test: ${checksumOf('studio').slice(0, 15)}.`;
