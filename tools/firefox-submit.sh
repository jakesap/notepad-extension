#!/usr/bin/env bash
# Submit the extension to addons.mozilla.org (the public, listed channel).
#
#   npm run submit:firefox -- --dry-run   everything except the upload: credential check,
#                                         version check, build, lint, both zips
#   npm run submit:firefox                the same, then upload for Mozilla's review
#
# Needs .env with FIREFOX_ISSUER (JWT issuer, "user:N:N") and FIREFOX_API_KEY (JWT secret),
# from https://addons.mozilla.org/developers/addon/api/key/. The version in manifest.json
# must be new to AMO. Optional: RELEASE_NOTES="..." for the version's "what's new" text.
# Zips and the metadata file go to build/firefox-submit.
set -euo pipefail

cd "$(dirname "$0")/.."
root="$(pwd)"
out="$root/build/firefox-submit"
dry=0
[[ "${1:-}" == "--dry-run" ]] && dry=1

[[ -f .env ]] || { echo "No .env (needs FIREFOX_ISSUER and FIREFOX_API_KEY)" >&2; exit 1; }
set -a; . ./.env; set +a

version="$(node -p 'require("./manifest.json").version')"
echo "== Notepad Extension $version"
node tools/amo.mjs check "$version"

npm run build
lint="$(npx web-ext lint --source-dir=dist --output=json 2>/dev/null || true)"
printf '%s' "$lint" | node -e '
let s = ""; process.stdin.on("data", d => s += d).on("end", () => {
  const j = JSON.parse(s);
  console.log(`== Lint: ${j.summary.errors} errors, ${j.summary.warnings} warnings`);
  for (const m of j.errors) console.log(`  ERROR ${m.code} ${m.file ?? ""}: ${m.message}`);
  const codes = [...new Set(j.warnings.map(m => m.code))];
  if (codes.length) console.log(`  warnings: ${codes.join(", ")}`);
  process.exit(j.summary.errors ? 1 : 0);
});'

rm -rf "$out" && mkdir -p "$out"
npx web-ext build --source-dir=dist --artifacts-dir="$out" --overwrite-dest >/dev/null
# Source for AMO's reviewers: every tracked file as it is in the working tree, so
# uncommitted changes (like the version bump) are included. .env is not tracked.
git ls-files -z | xargs -0 zip -q "$out/source.zip"

node -e '
const notes = {
  version: {
    approval_notes: [
      "Built with Vite + TypeScript; the uploaded source is the full repository.",
      "Requirements: Node.js 20+ and npm.",
      "Build: npm ci && npm run build",
      "The built extension is in dist/ (manifest.json is copied there by the build).",
    ].join("\n"),
  },
};
if (process.env.RELEASE_NOTES) notes.version.release_notes = { "en-US": process.env.RELEASE_NOTES };
require("fs").writeFileSync(process.argv[1], JSON.stringify(notes, null, 2));
' "$out/metadata.json"

echo "== Packaged:"
ls -1 "$out"

if (( dry )); then
  echo "== Dry run: nothing uploaded."
  exit 0
fi

echo "== Uploading $version to AMO (listed)"
npx web-ext sign \
  --channel=listed \
  --source-dir=dist \
  --artifacts-dir="$out" \
  --api-key="$FIREFOX_ISSUER" \
  --api-secret="$FIREFOX_API_KEY" \
  --upload-source-code="$out/source.zip" \
  --amo-metadata="$out/metadata.json" \
  --approval-timeout=0

node tools/amo.mjs status "$version" || true
