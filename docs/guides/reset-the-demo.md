# I want to reset the demo

**Prototype. Synthetic data only. Not for clinical use.** Wording is `draft-unreviewed`.

Each app resets differently. Everything here is made-up data.

**Studio and CCIS pages**
1. Nothing is stored on these pages. Reload the page and it starts clean.
2. To keep your work first, choose **Save work file** in the Studio. Reopen it later with **Open work file**.
3. On the CCIS **Run** screen, **Clear** empties the evaluation time and the status line. It does not untick packages.
4. Then load the built-in sample again (the first-run card or the sample button on each page).

**EMR Enhancer demo case** (whoever runs the server)
1. `npm run demo:seed` adds the demo case. Running it again does not add a second copy.
2. `npm run demo:reset` archives the demo case rather than deleting it, so the record of what happened stays.
3. The demo case uses the built-in demo question sets, not the pathways from a shared library package. To try a package, apply its pathway to a case ([Apply a pathway](apply-a-pathway.md)).

**If something looks wrong**
- The sample button is missing in the EMR: only an admin sees it, and it adds draft sets that two reviewers must approve before anyone can use them.
- The EMR does not start: ask whoever runs it to check the database is up (`node scripts/stack.js start`).
