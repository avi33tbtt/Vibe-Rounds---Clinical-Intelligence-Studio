// Studio's "Start here" cards (plan row U4.1a). Prototype. Synthetic data only. Not for clinical use. Wording is `draft-unreviewed` (U2.2, U2.6).
// The three cards are the same in every app; only `section` (a part of this page) and `tour` differ. The tours are written in U4.4 to U4.6.
export const START_HERE = Object.freeze({
  cards: [
    { id: 'clinician', title: 'I record and read cases', summary: 'Cases are recorded and read in the EMR Enhancer and the CCIS results page, not here. This page is where the content they use is written.', section: null, tour: 'clinician-case' },
    { id: 'builder', title: 'I build pathways and rules', summary: 'Write question sets, put them in a pathway, add record checks, and try them on sample data.', section: 'editor', tour: 'builder-pathway' },
    { id: 'reviewer', title: 'I review and publish', summary: 'Check your work, build a share package and download it for review.', section: 'publish', tour: 'reviewer-package' },
  ],
});
export const QUICK_LOOK_TOUR = 'demo';
