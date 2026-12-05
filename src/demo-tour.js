// A tiny demo tour for Studio (plan row U4.3b): three steps that describe the page. Prototype. Synthetic data only. Not for clinical use.
// It describes the screen and gives no clinical advice. Wording is `draft-unreviewed` (U2.2, U2.6). The real tours are U4.4 to U4.7.
export const DEMO_TOUR = Object.freeze({
  id: 'demo',
  title: 'A quick look at this page',
  steps: [
    { id: 'steps', text: 'This bar lists the steps on the page, in order. Choose one to jump to it. The marked one is where you are now.', target: '#shell-steps', nextWhen: { kind: 'manual' } },
    { id: 'library', text: 'Start here. Load a shared library from a folder, or use the built-in sample, which is made-up data for learning.', target: '#catalogue', nextWhen: { kind: 'manual' } },
    { id: 'share', text: 'The last step builds a share package from your work file. Nothing leaves this device until you download it.', target: '#publish', nextWhen: { kind: 'manual' } },
  ],
});
