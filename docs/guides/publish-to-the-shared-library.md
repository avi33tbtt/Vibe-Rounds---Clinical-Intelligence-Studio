# I want to publish to the shared library

**Prototype. Synthetic data only. Not for clinical use.** Wording is `draft-unreviewed`.

The Studio builds the files. It publishes nothing by itself. Publishing happens when a reviewer, who is not the author, approves a pull request on the shared library (Marketplace) repo.

1. Save everything you want to share to the work file: question sets, pathway, composition, record checks.
2. In the share package part, the **Share steps** show **Check**, **Build**, **Download**. If a step says **Stopped**, read the sentence under it and fix that first.
3. Choose **Build share package**. Read the sentence and the file table. If an item was refused, nothing is built: fix it and build again.
4. Choose **Download one file for the shared library**. You get one file. It is a snapshot of the moment you chose Build, so after any change, build again. The table also shows a fingerprint for each file.
5. Hand the file to whoever looks after the shared library. They merge it and open a pull request:
   `node scripts/merge-market.js --ccis <ccis-dir> --from-file <file>` then `node scripts/check-market.js --ccis <ccis-dir> --base origin/main`.
6. A reviewer reads the pull request. Once merged, a release is signed by the key holder; a pull request itself is not signed.

**If something looks wrong**
- "Nothing has been built yet": choose **Build share package** first.
- The EMR needs its own file (`ccis-package-bundle.json`, its own **Download** button). Never send that one to the shared library.
- A released file is never changed. To fix one, publish a new version.

Details: `docs/PUBLISH-TO-MARKETPLACE.md`.
