# User testing: task scripts and understanding quiz

**Prototype. Synthetic data only. Not for clinical use.** Wording is `draft-unreviewed` until a clinician has read it (U2.2, U2.6).

This is for round 1 and round 2 of testing (plan rows U5.3, U5.5). It tests **the tools and the tutorials**, not the person. It does not test clinical knowledge, and nothing here is a clinical standard.

## Part A: for the observer

**Who:** 3 clinicians run scripts C1 to C3 and the quiz. 3 clinical informatics doctors run I1 to I3 and the quiz. Nobody who built the tools. (Names: row U5.1, yours.)

**The rules of the session**
1. Read the participant card aloud. Give nothing else: no hints, no names of buttons, no "try the other tab".
2. Ask them to think aloud. If they go quiet, say only: "What are you thinking?"
3. If they ask "what does this mean?", do **not** answer. Write down the exact words they were looking at. That is the most useful finding.
4. They may use the in-app **Help**, **Start here** cards and tours, and the guides in `docs/guides/`. Write down when they do.
5. Stop a task at its time limit, say "thank you, let's move on", and mark it not finished. Never finish it for them.
6. Tell them at the start: made-up data only; they cannot break anything; you are testing the tools, not them.

**Set up before each session** (clean copy each time)
- Run the local stack (`node scripts/stack.js setup`, then `start`) and the Studio and CCIS pages. Use the sign-ins that `stack.js` prints; do not invent new ones.
- For **C1 and C2**: a registered synthetic patient and the DM/CKD pathway imported. `node scripts/e2e.js --pathway dm-ckd` leaves the DM/CKD case, its analysis result and the imported pathway in place.
- For **C3** the result must **not** already be acknowledged. `e2e.js` always acknowledges as `doctor1`, so use the snake variant (`npm run demo:run` in the EMR), which leaves its result unacknowledged. If you would rather use DM/CKD, ask for the small row that adds a stop-before-acknowledge option (named in U4.15).
- For **I1 and I2**: Studio open, no library loaded, nothing saved (the page keeps nothing between visits).
- For **I3**: the EMR signed in as an admin with the sample package not yet imported (see `docs/guides/reset-the-demo.md`).
- Start a timer per task. Screen-record if the person agrees.

**Record per task** (one row per person and task)

| Person | Task | Finished unaided? (yes / with a guide / no) | Minutes | Errors (wrong clicks, dead ends) | Where they hesitated | "What does this mean?" (exact words) | Used Help or a tour? |
|---|---|---|---|---|---|---|---|

## Part B: participant cards (read aloud, one at a time)

Each card is what the participant hears. It uses everyday words and names no button.

**C1. Open a case and add a pathway (limit 5 minutes).** "You are looking after a made-up patient with diabetes and kidney disease. Open a case for them, and set it up so it asks for what the diabetes and kidney pathway says to record."
*Done when:* a case is open for a registered patient and the DM/CKD pathway is applied (its chip shows). *Watch for:* looking for a button on the wrong tab; confusion between a pathway and a case; the "Practice details" block mistaken for a real patient.

**C2. Find what is missing (limit 5 minutes).** "Before anything is run, tell me in your own words what is not recorded for this patient, and what that will mean for the results."
*Done when:* they use **Before you run** (or the same information in the analysis result) and state at least one gap and that the matching result will say it needs data. *Watch for:* reading a blank as "normal"; not finding the part of the page.

**C3. Acknowledge a result (limit 3 minutes).** "A result for this case has come back. Look at it and tell me what each kind of line is saying. Then mark that you have seen it."
*Done when:* they read at least two different statuses aloud correctly and acknowledge. *Watch for:* treating **Acknowledge** as approval; confusion between "Needs data" and "Cannot be given".

**I1. Add a question to a pathway (limit 10 minutes).** "In the authoring tool, load the sample. Pick a pathway and add one more question to it, using a question set that already exists."
*Done when:* the pathway lists the extra question set and the check shows no must-fix item. *Watch for:* not finding the sample; confusing question set, clinical item and pathway; the order of sections.

**I2. Prepare it for sharing (limit 10 minutes).** "You are happy with it. Get it ready to go into the shared library."
*Done when:* they check, build and download the share package. (Putting it into the library and approving it is outside this test: it needs two reviewers.) *Watch for:* two download buttons and which one to choose; reading a refusal.

**I3. Review an import (limit 10 minutes).** "In the clinician app, bring in the sample package, and tell me whether you would approve it, and why."
*Done when:* the package is imported to review, they find the list of clinical items and who defines each, and give a reason for approve or not. *Watch for:* not finding Import; the meaning of "defined by"; blocker messages.

**Success targets** (from the plan): a clinician finishes C1 to C3 unaided in under 10 minutes in total, at least 5 of 6 people. An informatician finishes I1 and I2 unaided in under 20 minutes in total, at least 5 of 6. With 3 people per group, count both groups together.

## Part C: the understanding quiz (5 questions, no hints, both groups)

Ask aloud or on paper. Score each as right, partly right or wrong. Answers come from the shared status words, the guides and the result-reading tour.

1. **What does "Needs data" mean?** *Answer:* the analysis could not give a result because something it depends on is not in the record. It is neither a normal nor an abnormal result.
2. **A box in a case is left empty. What does the system treat it as?** *Answer:* not recorded. A blank is never read as normal or as "none". Missing is not absent.
3. **What is the difference between "Needs data" and "Cannot be given"?** *Answer:* "Needs data" means an entry is missing and recording it could change the result. "Cannot be given" means the record does not allow this to be stated at all; it is not a result of any kind.
4. **What does Acknowledge mean?** *Answer:* "I have seen this". It is not an approval of the result.
5. **Does a pathway tell the clinician what to do?** *Answer:* no. It is the set of things to record for a clinical situation. It guides what to write down and decides nothing.

## Part D: after each session

Fill the record table, write the quiz scores, and add every "what does this mean?" quote to one list. Row U5.4 turns the list into fix rows ranked by how many people hit each one.

**Limits of this document:** the scripts have not been run with a person; the set-up for C3 uses the snake variant (see above); I3 assumes the sample package shown in the guides; the time limits are my guesses and should be changed after the first session.
