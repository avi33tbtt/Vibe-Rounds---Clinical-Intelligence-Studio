# Clinical informatics primer: the diabetes and kidney example

**Prototype. Synthetic data only. Not for clinical use.** Wording is `draft-unreviewed` until a clinician and an informatician have read it (U2.6). Nothing here is clinical advice.

This page explains the building blocks using one example: **diabetes (DM)**, **chronic kidney disease (CKD)** and the two together (**DM + CKD**). Each term has its plain name first and the technical name in brackets, because you will meet both. The sample content is made up for learning.

## The example in one paragraph

A ward sees patients with diabetes, patients with kidney disease, and some with both. All of them need the same basics recorded: why they came, examination, vital signs, fluid balance and times. Diabetes adds glucose and HbA1c. Kidney disease adds creatinine, eGFR and urine albumin. The two conditions should not each reinvent the basics, and a patient with both should not be asked the same question twice.

## The building blocks

**Question set (element).** A named, versioned group of related things to record, such as "vital signs" or "kidney function". Each question has a type, a unit and the states a clinician may give it: a value, "unknown", "not recorded", "entered in error". A question set holds no thresholds, no bands and no advice. In the example: `core.vitals`, `dm.glycaemic-monitoring`, `ckd.kidney-function`.

**Clinical item (concept).** The shared meaning of one thing that can be recorded, such as "glucose" or "creatinine". Items are matched by their key, never by a similar-looking label. One item has one unit.

**Who defines this question (concept owner).** Exactly one question set defines each clinical item, and any other set that uses it points to the owner instead of redefining it. In the example, blood glucose is defined in `dm.glycaemic-monitoring`; the ketoacidosis set `dm.dka` points to it. Blood pressure is defined in `core.vitals`; the hypertension set points to it. A second owner is refused when you publish, so two sets can never quietly disagree about what "glucose" means or in which unit.

**Pathway.** The set of question sets needed for one clinical situation, in the order they appear on the entry form, with the conditions (contexts) that switch parts on. A pathway describes what information is needed. It never orders, authorises or automates treatment. In the example: the DM pathway, the CKD pathway, and the DM + CKD pathway.

**Why two pathways share one question.** The DM and CKD pathways both list the same six core question sets (presentation, examination, assessment and plan, vital signs, fluid balance, event times). The DM + CKD pathway lists those six once, then adds the two diabetes sets and the two kidney sets. A patient with both conditions therefore sees one vital-signs form, not two, and a value entered once is the one every analysis reads. This works because the core sets are shared by reference, not copied.

**Record checks (rule pack).** A reviewed list of checks that look for gaps and disagreements in the record, for example an item that should be there and is missing, or two entries that disagree. They show a visible note with the check's name, its version and the records it read. They never act, never order and never give advice. Version 1 allows data-quality checks only. Any value a check needs from a site, such as a time window, is declared but switched off, and a clinician at the site chooses it.

**Analysis (analytics package).** A described calculation over the record. It names the question sets it reads, so it works on any pathway that contains them. In the example, one analysis reads the latest HbA1c and the latest eGFR and compares when each was documented against a time window. It only looks at documentation, not at what the values mean. The window it uses ships switched off. If an input is missing the answer is "Needs data" or "Cannot be given", never a guess.

**Share package, shared library, case snapshot, analysis result.** The Studio builds a share package. A reviewer approves it into the shared library. The EMR imports it and records cases. The EMR hands over a case snapshot (no name, ID or free text). The CCIS screens read it against the pathway and produce an analysis result, which the EMR can import back. See [How the pieces fit](guides/how-the-pieces-fit.md).

## Three rules that explain most of the design

1. **Missing is not absent, and unknown is not normal.** A blank is never read as "none". It is shown as not recorded.
2. **One owner, one unit, one meaning** for every clinical item.
3. **Published files never change.** A fix is a new version, and a case stays locked to the version it used.

## Where to go next

- Try it: [Build a pathway](guides/build-a-pathway.md), [Test a record check](guides/test-a-record-check.md).
- Read a result: [See why a result says "Needs data"](guides/why-needs-data.md).
- Full term list: `docs/VOCABULARY.md`. Plain names: `glossary.json`.
