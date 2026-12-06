# I want to review a package

**Prototype. Synthetic data only. Not for clinical use.** Wording is `draft-unreviewed`.

A package is the file a builder shares (question sets and a pathway). Reviewing it happens in the EMR Enhancer. Reading it is not the same as approving it, and a green check proves the files are intact, not that the content is right.

1. Open the **Import** tab and the part called **Import a shared library package**.
2. Choose the package file. Read the **problems to fix first** before anything else. Common ones: the file differs from what was built (build it again in the Studio), or a clinical item has no agreed unit.
3. Read the map of clinical items. Check that each question set is the one source for its items, so two sets never define the same item.
4. Accept the question sets that are ready. They become drafts.
5. Submit the drafts for review. A reviewer who is not the author approves them; the plan asks for two clinical informatics reviewers. An admin then publishes the sets.
6. Once the sets are published, accept the pathway and publish it. A pathway cannot go first.
7. Only then can a clinician add the pathway to a case ([Apply a pathway](apply-a-pathway.md)).

**If something looks wrong**
- You cannot approve your own work: ask a second reviewer.
- A pathway is "waiting": its question sets are not published yet. Publish them, then accept the pathway again.
- The same id and version with different content is always refused. The fix is a new version from the builder.
