---
name: chrome-submit
description: Submit Notepad Extension to the Chrome Web Store - bump the version, build, zip dist, upload through the Chrome Web Store API v2 with the service account, submit for review, and check whether it is published. Use whenever the user says "submit to Chrome", "publish to the Chrome Web Store", "release on Chrome", "upload to CWS", "ship the Chrome version", "is the Chrome version approved / live", or asks to test the Chrome submission workflow, even if they don't say "skill". For both stores at once, run this and the firefox-submit skill.
---

# Submit to the Chrome Web Store

The work is done by [tools/chrome-submit.sh](../../../tools/chrome-submit.sh) (`npm run submit:chrome`)
and its API helper [tools/cws.mjs](../../../tools/cws.mjs). Use them; don't reimplement the steps.

## Credentials

`.env` in the repo root (gitignored, never commit it, never print its values):

- `CHROME_PUBLISHER_ID`: from the Developer Dashboard, Publisher > Settings
- `CHROME_EXTENSION_ID`: the 32-char item id (`llalomgpmhbiehnimkkbclmkgobillba`)
- `CHROME_SERVICE_ACCOUNT_KEY`: path to the service account's JSON key (`chrome-service-account.json`,
  gitignored). Never print or open its contents. If you need to sanity-check it, print only `type` and
  whether `private_key` exists.

The service account must be added under Account in the Chrome Web Store Developer Dashboard (only one per
publisher), and the Chrome Web Store API must be enabled in its Google Cloud project. It needs no IAM roles.
cws.mjs signs a JWT with the key and exchanges it for a token with the `chromewebstore` scope.

## Steps

1. **Version.** Bump `"version"` in `manifest.json` (not package.json). It must be newer than both the
   published version and any version in review. Chrome and Firefox share the manifest, so if Firefox
   is being submitted too, use the same bump for both. Default to a patch bump.
2. **Dry run:** `npm run submit:chrome -- --dry-run`. This checks the credentials and version against the
   store (`cws.mjs check`: exit 1 if the version isn't newer or a submission is already in review),
   builds, and zips `dist/` to `build/chrome-submit/notepad_extension-<version>.zip`.
3. **Confirm before uploading**, unless the user already said to upload in this request. Submitting
   puts the version in Google's review queue, and it auto-publishes when approved.
4. **Submit:** `npm run submit:chrome`. It uploads (`upload: SUCCEEDED`), calls publish
   (`PENDING_REVIEW`), and prints the status.
5. **Status later:** `npm run submit:chrome -- --status`. `submitted: PENDING_REVIEW vX` = in review;
   once `published: PUBLISHED vX` shows the new version, it's live. Review usually takes hours to a few days.
   `node tools/cws.mjs status --json` (with .env loaded) shows the raw response.
6. **Afterwards**, remind the user to commit the version bump. Use the `pr` skill if they want it shipped.

## Limits

- The API updates an existing item only. It can't edit the store listing, screenshots, privacy
  practices, or permission justifications. Those stay in the dashboard
  (https://chrome.google.com/webstore/devconsole/). A new permission in `manifest.json` usually needs a
  justification filled in there, or review rejects it.
- Only one submission can be in review at a time. To replace it, cancel it in the dashboard first
  (the API also has `:cancelSubmission`, but cws.mjs doesn't wrap it).

## If it fails

- `token exchange: HTTP 400/401`: bad or revoked JSON key. Make a new key in Google Cloud.
- `HTTP 403` on the store calls: the service account isn't added in the dashboard's Account section,
  the API isn't enabled, or the publisher/item ids are wrong.
- `upload did not succeed`: the JSON shows the item errors (often the version not being higher, or a
  manifest problem). Load `dist/` with `npm run chrome:test` to check the manifest locally.
