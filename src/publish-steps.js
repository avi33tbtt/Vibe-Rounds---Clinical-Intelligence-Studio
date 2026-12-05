// PUBLISH STEPS (row U3.4e1): from what has happened so far to three steps (Check, Build, Download) and one sentence on what to do next.
// Pure: no DOM, clock, network or storage. Display only: it changes no result and no file. Wording is `draft-unreviewed` (U2.2, U2.6).
// Prototype. Synthetic data only. Not for clinical use. Nothing here publishes: a person does that by sharing the downloaded file.
//
// Inputs are plain flags and never text from a file, so nothing untrusted can reach a sentence: `checked` is true (passed), false
// (found problems) or anything else (not done); `built` is 'ok', 'refused' or anything else (not done); `fileCount` is a whole number.
export const STEP_STATES = Object.freeze(['todo', 'current', 'done', 'blocked']);
const NEXT = Object.freeze({
  start: 'Start with Check: look for problems in your items before you build.',
  problems: 'The check found problems. Fix them, then check again.',
  build: 'The check passed. Build the share package.',
  refused: 'The build was refused. Read the problem to fix first, then build again.',
  download: 'The share package is built. Download the one file for the shared library.',
  none: 'The build made no new files, so there is nothing to share.',
});

export function publishSteps({ checked = null, built = null, fileCount = 0 } = {}) {
  const c = checked === true ? 'ok' : checked === false ? 'problems' : null;
  const b = built === 'ok' ? 'ok' : built === 'refused' ? 'refused' : null;
  const n = Number.isInteger(fileCount) && fileCount > 0 ? fileCount : 0;
  const ready = b === 'ok' && n > 0;
  const check = c === 'ok' ? 'done' : c === 'problems' ? 'blocked' : b === null ? 'current' : 'todo';
  const build = b === 'ok' ? 'done' : b === 'refused' ? 'blocked' : c === 'ok' ? 'current' : 'todo';
  const download = ready ? 'current' : 'todo';
  const next = b === 'refused' ? NEXT.refused : b === 'ok' ? (ready ? NEXT.download : NEXT.none) : c === 'problems' ? NEXT.problems : c === 'ok' ? NEXT.build : NEXT.start;
  return Object.freeze({
    steps: Object.freeze([
      Object.freeze({ id: 'check', label: 'Check', state: check }),
      Object.freeze({ id: 'build', label: 'Build', state: build }),
      Object.freeze({ id: 'download', label: 'Download', state: download }),
    ]),
    next,
  });
}
