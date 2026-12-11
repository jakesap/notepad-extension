#!/bin/bash
# Store screenshots and promo art for the Chrome Web Store and Firefox Add-ons, captured from the real
# popup (docs/promo.md).
#   tools/promo/make.sh [shots|store|check|all]   (default all; run from anywhere; npm run promo)
#     shots   build the extension and capture each shot in headless Chromium ($WORK/raw/)
#     store   compose the store images from the captures (template.html)
#     check   every expected image at its exact size, nothing extra, captions within the copy rules
# Output (gitignored) in build/promo/ (OUT=DIR to change), per variant (dark by default):
#   chrome/<variant>/screenshots/NN-name.png  1280x800  captioned, Chrome Web Store (first 5)
#   chrome/<variant>/small-promo-440x280.png, marquee-1400x560.png   Chrome promo tiles
#   chrome/store-icon-128.png                 128x128   store icon (96x96 art, 16 px transparent edge)
#   firefox/<variant>/screenshots/NN-name.png 1280x800  captioned, addons.mozilla.org
#   firefox/icon-64.png, icon-32.png                    AMO listing icon
#   clean/<variant>/NN-name.png               1280x800  the bare popup, no caption (press, website)
# Env: REF=<git ref>   capture that commit instead of the working tree (git archive into $WORK/src)
#      VARIANTS=dark,light   variants from tools/promo/shots.mjs (default: dark)
#      ONLY=02   one shot (or 02,04) while staging: captures and composes just those, skips art and check
#      WORK=$TMPDIR/notepad-promo (scratch), NO_BUILD=1 (reuse dist/ as it is)
# Needs node + npm and Playwright's Chromium (npx playwright install chromium; make.sh does it once).
set -e
HERE=$(cd "$(dirname "$0")" && pwd)
REPO=$(cd "$HERE/../.." && pwd)
export OUT=${OUT:-$REPO/build/promo}
export WORK=${WORK:-${TMPDIR:-/tmp}/notepad-promo}
WHAT=${1:-all}
command -v node > /dev/null || { echo "FAILED: node is not on PATH"; exit 1; }
[ -d "$REPO/node_modules/playwright" ] || { echo "FAILED: no node_modules/playwright (npm install)"; exit 1; }

# The popup to capture: the working tree's dist/, or a snapshot of REF built in $WORK/src.
build() {
  if [ -n "$REF" ]; then
    rm -rf "$WORK/src"; mkdir -p "$WORK/src"
    git -C "$REPO" archive "$REF" | tar -x -C "$WORK/src"
    ln -s "$REPO/node_modules" "$WORK/src/node_modules"
    (cd "$WORK/src" && npx tsc && npx vite build --logLevel warn && cp manifest.json dist)
    export DIST=$WORK/src/dist
    echo "build: $REF -> $DIST"
  elif [ -z "$NO_BUILD" ]; then
    (cd "$REPO" && npm run --silent build > "$WORK/build.log" 2>&1) || { echo "FAILED: npm run build ($WORK/build.log)"; tail -20 "$WORK/build.log"; exit 1; }
    echo "build: working tree -> $REPO/dist"
  fi
}

browser() {
  # a no-op once Playwright's Chromium for this version is in ~/Library/Caches/ms-playwright
  (cd "$REPO" && npx --no-install playwright install chromium > "$WORK/playwright-install.log" 2>&1) \
    || { echo "FAILED: npx playwright install chromium ($WORK/playwright-install.log)"; exit 1; }
}

mkdir -p "$WORK"
case "$WHAT" in shots|all) build; browser; node "$HERE/capture.mjs" ;; esac
case "$WHAT" in store|all) node "$HERE/compose.mjs" ;; esac
case "$WHAT" in check|all)
  if [ -n "$ONLY" ]; then echo "check: skipped (ONLY=$ONLY)"; else node "$HERE/check.mjs"; fi ;;
esac
echo "promo: done ($WHAT${REF:+ from $REF}) -> $OUT"
