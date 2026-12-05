// Studio tour "Build a pathway" (plan rows U4.5a and U4.5b): data only. Prototype. Synthetic data only. Not for clinical use.
// It describes the screen and the steps and gives no clinical advice. Wording is `draft-unreviewed` (U2.2, U2.6).
// Every target is a section of the page, so it exists on a clean page. Nothing is stored (D-U3). The sample is made-up data for learning.
const M = { kind: 'manual' };
// Part 1 (U4.5a): load the sample, create a question set, choose a clinical item, check it.
const PART1 = [
  { id: 'library', text: 'Start with the Catalogue. Choose Load the built-in sample. It is made-up data for learning, and it also opens a sample work file.', target: '#catalogue', nextWhen: M },
  { id: 'question-set', text: 'In the question set editor, choose New question set. Give it a name and add the questions a clinician would record. Save it to the work file.', target: '#editor', nextWhen: M },
  { id: 'clinical-item', text: 'Each question stands for a clinical item. Open Who defines this question to see which question set is the one source for an item, so two sets never define the same item.', target: '#editor details', nextWhen: M },
  { id: 'check', text: 'Choose Check. Problems come with a plain sentence about what happened and what to do next. The code is kept under Details.', target: '#editor', nextWhen: M },
];
// Part 2 (U4.5b): compose a pathway, try a record check, download the share package.
const PART2 = [
  { id: 'pathway', text: 'In the pathway composer, choose New pathway and put question sets in order. A pathway is the set of things to record for a clinical situation.', target: '#composer', nextWhen: M },
  { id: 'compose', text: 'Composition joins pathways into one. It shows where two pathways ask the same question, and which choice is used. Nothing is merged without showing it.', target: '#composition', nextWhen: M },
  { id: 'record-checks', text: 'Record checks look for gaps and disagreements in a record. Use Run to try them on the sample record. A check shows a note. It never acts and never gives advice.', target: '#rules', nextWhen: M },
  { id: 'share', text: 'Choose Build share package, then download it. The steps show Check, Build, Download. Nothing leaves this device until you download it, and a reviewer decides what is published.', target: '#publish', nextWhen: M },
];
export const BUILDER_TOUR = Object.freeze({ id: 'builder-pathway', title: 'Build a pathway', steps: [...PART1, ...PART2] });
