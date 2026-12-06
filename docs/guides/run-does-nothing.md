# I want to fix "nothing happens when I click Run"

**Prototype. Synthetic data only. Not for clinical use.** Wording is `draft-unreviewed`.

On the CCIS **Run** screen the button stays switched off until everything it needs is there. The line under the button says what is still missing.

1. **Load a shared library first.** Without it there is nothing to run.
2. **Choose a pathway**, then tick at least one package in the list ("Choose at least one package"). Packages that can run are ticked for you.
3. **Import a case snapshot.** It comes from the EMR (**Download case snapshot**).
4. **Type an evaluation time**, for example 2026-01-01T00:00:00Z. The page never reads the clock for you.
5. Press **Run**. The line under it says "Run complete" with the number of results and skipped items, and the results appear on **Read results**.

Packages marked "Needs data" run only if you tick **Also run items that need data**. Changing a choice or the time clears an earlier status, on purpose.

**In the Studio record check tester** the same idea applies: **Run** works after you choose a sample record file ("Pick a sample first"), and the file must be a case snapshot, not any file.

**Other messages**
- "The run was refused", sometimes with a rule number: the run was stopped before it started. Keep the number and tell your admin. You can also check the case first (**Before you run**, **Check this case** in the EMR).
- "The run could not be completed": try again with the same files; if it repeats, tell your admin.
- "The run failed. The record holds the reason and no results.": read the reason in the analysis result.
