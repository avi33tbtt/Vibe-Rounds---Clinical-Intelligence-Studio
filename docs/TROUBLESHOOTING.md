# Troubleshooting: "If you see..."

**Prototype. Synthetic data only. Not for clinical use.** Wording is `draft-unreviewed` until a clinician and an informatician have read it (U2.6).

Find the message, then do what it says. Messages in quotes are the exact sentences the pages show, with their code in brackets; the code is also kept under **Details** on the page. If your message is not here, keep the code and tell your admin.

## On the Studio page

**If you see:** "This id and version is already in the shared library with different content." *(M-006)*
Published versions never change. Give your changed item a new version number, then build again.

**If you see:** "An item does not match its fingerprint." *(W-004)*
Do not use this file. Open the last copy you trust.

**If you see:** "The work file has a format this version does not read." *(W-003)*
Open it with the version of Studio that saved it, or save it again from there.

**If you see:** "The work file is too large." *(W-002)*
Split the work into smaller work files.

**If you see:** "The fingerprint of the locked version does not match the published file." *(M-009)*
Do not use it. Lock the version again from the shared library.

**If you see:** "Two values with different units are combined with no stated conversion." *(CCIS-V4-004)*
Add the conversion, or use values with the same unit.

## When Run does nothing

The CCIS **Run** button stays off until a library is loaded, a pathway is chosen, a case snapshot is imported and an evaluation time is typed. See [Fix "nothing happens when I click Run"](guides/run-does-nothing.md). In the Studio record check tester, choose a sample file first.

## When importing or sharing a package

- **Import problems about fingerprints, units or value lists.** The package is not the one that was built. Build it again in the Studio and import the new file.
- **A check on the shared library says a released file was changed** (`C2-IMM-CHANGED`). A released file is never edited. Make a new version, or for a draft, use the reviewed refresh list.
- **A check says a signature is not valid or is missing** (`C2-SIG-INVALID`, `CCIS-S-007`, `C2-SIG-MISSING`). The index changed after it was signed, or it was never signed. The key holder signs again on release day. A pull request itself is not signed.
- **The same id and version with different bytes.** Always refused, everywhere. Make a new version.

## When running a case and its analysis

- **The server says `503 context_not_configured`** when you download the case snapshot or import a result. A server key (`CONTEXT_REF_SECRET`) is missing or shorter than 32 characters. Whoever runs the server sets it.
- **The analysis stops and writes nothing** (CCIS exit 1). The case snapshot and the pathway do not fit. Read the **Before you run** check first: it says in plain words what the record lacks.
- **The server says `422 run_record_invalid`** when you import a result. The file is not an analysis result from CCIS. Import the file the run wrote.

## About the demo

- **The demo stops with an error for another question set or version.** Only one analysis package is mapped to the demo case. This is by design.
- **Some outputs say "not enabled".** That is the honest default: a value a local clinician must choose has not been chosen. Demo placeholder values, when used, are test-only.
- **`demo:seed` or `demo:reset` fails.** They start their own server and need the database up. See [Reset the demo](guides/reset-the-demo.md).
- **Nothing was tried in a real browser by the build sessions.** Look through each screen yourself before a live demo.

Nothing here is clinical advice. See also [Task guides](guides/README.md).
