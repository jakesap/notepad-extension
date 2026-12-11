---
name: firefox-submit
description: Submit Notepad Extension to the Firefox Add-ons store (addons.mozilla.org / AMO) - bump the version, build, lint, package the extension and source zips, upload a listed version for Mozilla's review, and check its review status. Use whenever the user says "submit to Firefox", "publish to AMO", "release on Firefox", "ship the Firefox version", "upload to Mozilla", "is the Firefox version approved", or asks to test the Firefox submission workflow, even if they don't say "skill".
---

# Submit to Firefox (AMO)

The work is done by [tools/firefox-submit.sh](../../../tools/firefox-submit.sh) (`npm run submit:firefox`)
and its read-only AMO helper [tools/amo.mjs](../../../tools/amo.mjs). Use them; don't reimplement the steps.

## Credentials

`.env` in the repo root (gitignored, never commit it, never print its values):

- `FIREFOX_ISSUER`: the JWT **issuer** (`user:N:N`), passed to web-ext as `--api-key`
- `FIREFOX_API_KEY`: the JWT **secret** (64 hex), passed to web-ext as `--api-secret`

The names are swapped relative to web-ext's flags; the script handles it. Keys come from
https://addons.mozilla.org/developers/addon/api/key/. To inspect `.env`, show variable names only
(`sed -E 's/=.*/=<redacted>/' .env`).

## Steps

1. **Version.** AMO rejects a version it has seen, including rejected or deleted ones. Bump `"version"` in
   `manifest.json` (not package.json, which stays 0.0.0). Ask the user for patch/minor/major if unclear.
   Default to a patch bump. Keep `browser_specific_settings.gecko.data_collection_permissions` (`none`);
   AMO requires it.
2. **Dry run:** `npm run submit:firefox -- --dry-run`. This checks the credentials, checks that the version
   is new (exit 1 if not), builds, lints (fails on lint *errors*), and writes `build/firefox-submit/`:
   the extension zip, `source.zip` (tracked files from the working tree, so uncommitted edits are
   included; `.env` is untracked so it is never in it), and `metadata.json` (approval notes with build
   steps for reviewers). Known harmless warnings: `ICON_SIZE_INVALID` (one logo.png for all sizes) and
   `UNSAFE_VAR_ASSIGNMENT` (innerHTML inside bundled React/TipTap).
3. **Confirm before uploading.** The upload puts a version in the public listing's review queue and
   burns that version number, so confirm with the user unless they already said to submit in this request.
4. **Submit:** `RELEASE_NOTES="..." npm run submit:firefox` (RELEASE_NOTES optional; offer to draft it
   from `git log` since the last version tag/bump). Uses `--approval-timeout=0`, so it returns once AMO
   has accepted the upload and doesn't wait for review.
5. **Status later:** `bash -c 'set -a; . ./.env; set +a; node tools/amo.mjs status <version>'`.
   AMO file status `unreviewed` = in queue, `public` = approved and live. Review takes minutes
   (automated) to days (human, likelier with minified bundles plus source).
6. **Afterwards**, remind the user that the version bump in `manifest.json` (and anything else
   uncommitted) should be committed. Use the `pr` skill if they want it shipped.

## If it fails

- `HTTP 401/403` from amo.mjs: wrong or expired keys, or the two values swapped.
- `Version X is already on AMO`: bump manifest.json.
- web-ext sign validation errors: run `npx web-ext lint --source-dir=dist` and read the full messages.
- A reviewer can't build the source: the approval notes say `npm ci && npm run build`. Reproduce in a
  scratch dir by unzipping `source.zip` there and running the same, then diff the `dist/` folders.
