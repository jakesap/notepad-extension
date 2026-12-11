#!/usr/bin/env bash
# Submit the extension to the Chrome Web Store.
#
#   npm run submit:chrome -- --dry-run   everything except the upload: credential and version
#                                        check against the store, build, zip
#   npm run submit:chrome                the same, then upload the zip and submit it for review
#   npm run submit:chrome -- --status    just print the store's state (published / in review)
#
# Needs .env with CHROME_PUBLISHER_ID, CHROME_EXTENSION_ID and CHROME_SERVICE_ACCOUNT_KEY
# (path to the service account's JSON key; gitignored). The version in manifest.json must be
# newer than the store's. The zip goes to build/chrome-submit.
set -euo pipefail

cd "$(dirname "$0")/.."
root="$(pwd)"
out="$root/build/chrome-submit"
mode="${1:-}"

[[ -f .env ]] || { echo "No .env (needs CHROME_PUBLISHER_ID, CHROME_EXTENSION_ID, CHROME_SERVICE_ACCOUNT_KEY)" >&2; exit 1; }
set -a; . ./.env; set +a

if [[ "$mode" == "--status" ]]; then
  exec node tools/cws.mjs status
fi

version="$(node -p 'require("./manifest.json").version')"
echo "== Notepad Extension $version"
node tools/cws.mjs check "$version"

npm run build
rm -rf "$out" && mkdir -p "$out"
zip="$out/notepad_extension-$version.zip"
(cd dist && zip -qr "$zip" . -x '.*')
echo "== Packaged: $zip"

if [[ "$mode" == "--dry-run" ]]; then
  echo "== Dry run: nothing uploaded."
  exit 0
fi

echo "== Uploading $version to the Chrome Web Store"
node tools/cws.mjs upload "$zip"
echo "== Submitting for review"
node tools/cws.mjs publish
node tools/cws.mjs status
