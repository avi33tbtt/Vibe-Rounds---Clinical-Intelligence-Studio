# I want to test a record check

**Prototype. Synthetic data only. Not for clinical use.** Wording is `draft-unreviewed`.

A record check looks for gaps and disagreements in a record. It shows a note. It never acts and never gives advice. Only data-quality checks are allowed.

1. In the record checks part, choose **New record checks**. Add the pathway it belongs to with **Add pathway**, then the inputs it reads with **Add input**.
2. Add a parameter only if the check needs a local setting (**Add parameter**). A parameter is declared only and is switched off by default; a clinician at the site chooses its value, never this tool.
3. Choose **Save to work file**, then **Build record checks**.
4. In the tester, choose a sample record file ("Sample context"). It must be made-up data. Add a test time if the check depends on dates.
5. Choose **Run**. Each check shows one of:
   - **Fired**: the gap or disagreement was found. A prompt is shown, never acted on.
   - **Did not fire**: it was not found in this record.
   - **Not evaluated**: the check could not be run on this record, for example because an input is missing.
   - **Unknown**: the result could not be read.
6. Try a record that has the gap and one that does not. A good check fires on the first and not on the second.

**If something looks wrong**
- "Pick a sample first": choose a sample file before **Run**.
- "The sample file is not JSON" or "not a context object": the file is not a case snapshot. Use one downloaded from the EMR or the sample.
- Nothing is stored: sample data is never kept.

**Next:** [Publish to the shared library](publish-to-the-shared-library.md).
