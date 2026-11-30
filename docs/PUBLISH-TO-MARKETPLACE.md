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

## 4. Release and sign (owner only)
Pull requests are not signed: contributors have no key, and any index change makes an old signature stale. A release is signed by the key holder, offline (ED-205 to ED-207):
1. Pull the merged Marketplace `main`.
2. From a CCIS checkout: `node ccis-sign-cli.js sign --market <marketplace-dir> --key <private.pem> --at <UTC time, for example 2026-11-30T06:00:00Z>`. The key is kept outside every git work tree; the command refuses a key inside one.
3. Check: `node ccis-sign-cli.js verify --market <marketplace-dir> --trusted <marketplace-dir>/trusted-keys.json`.
4. Commit `index.sig.json`, tag `v...`, push. CI runs `check-market.js --signature require` on the tag. A merge after signing makes the signature stale (`CCIS-S-007`): sign again for the next tag.
The private key never goes into a repo, a zip, CI or a chat. Details: Marketplace `docs/PUBLISHING.md`.

## What a green check does not prove
It proves bytes, checksums and validation. A signature on a release tag proves that the holder of a key in `trusted-keys.json` approved exactly those index bytes; it does not say who that person is beyond the list. Neither proves the content is clinically safe. All clinical wording is demo content until a named clinician owner reviews it.
