# Publish to the Marketplace

**Prototype. Synthetic data only. Not for clinical use.**

The Studio builds the files. It does not publish anything. A pull request on the Marketplace repo does that, after review.

## 1. Build and download
1. Save the artefacts you want to publish to the workspace (element editor, pathway composer, composition, rule builder).
2. In the Publish bundle section press **Build publish bundle**. Read the sentence and the file table. If an artefact was refused, nothing is built: fix it and build again.
3. Press **Download** for each file, or **Download all**. The files are a snapshot of the moment you pressed Build. After any change, build again.

## 2. Put the files in a folder
A browser cannot download a folder, so each file name holds its path with `/` written as `__`. Make an empty folder and put the files back like this:

| Downloaded file | Place it as |
|---|---|
| `index.json` | `index.json` |
| `artefacts__<id>__<version>.json` | `artefacts/<id>/<version>.json` |

Split on `__`. This is safe: an artefact id is lower case letters, digits, hyphens and dots, so it never holds `__`.

`ccis-package-bundle.json` is for the EMR import only. Do not put it in the folder and do not send it to the Marketplace.

The EMR file also needs the CCIS terminology package (`ccis/examples/ecosystem/ecosystem.local-terms.terminology-package.json` in the CCIS repo). Choose it with the file input on the publish screen before you click Build; without it the EMR lists blockers for code fields. It goes only into `ccis-package-bundle.json`: it is not published to the Marketplace (CCIS C15a stays locked).

## 3. Merge, check, pull request
Follow the Marketplace `docs/PUBLISHING.md` from its step 2: `node scripts/merge-market.js --ccis <ccis-dir> --from <folder>`, then `node scripts/check-market.js --ccis <ccis-dir> --base origin/main`, then open a pull request. A reviewer who is not the author reads it, and the repo owner merges. Do not write artefact files or index entries by hand.

## What a green check does not prove
It proves bytes, checksums and validation. It does not prove who published an artefact (signing is later work) and it does not prove the content is clinically safe. All clinical wording is demo content until a named clinician owner reviews it.
