#!/usr/bin/env bash
# Build the extension and get it into Chrome.
#
#   npm run chrome         build, then open chrome://extensions in your Google Chrome
#                          with the dist path on the clipboard. Chrome (137+) no longer
#                          lets a script load an unpacked extension, so the first time you
#                          click "Load unpacked" and paste the path (Cmd+Shift+G, Cmd+V).
#                          After that, rerun this and click the extension's reload arrow.
#   npm run chrome:test    build, then launch Playwright's Chromium with the extension
#                          already loaded, in its own profile (build/chrome-profile), so
#                          nothing has to be clicked. Notes persist between runs.
set -euo pipefail

cd "$(dirname "$0")/.."
root="$(pwd)"
dist="$root/dist"
mode="${1:-chrome}"

npm run build

case "$mode" in
  chrome)
    printf '%s' "$dist" | pbcopy
    open -a "Google Chrome" "chrome://extensions/"
    cat <<EOF

Built: $dist  (path copied to the clipboard)

First time: turn on "Developer mode" (top right), click "Load unpacked",
press Cmd+Shift+G, Cmd+V, Enter, then Select.
Already loaded: click the reload arrow on the Notepad Extension card.
EOF
    ;;
  test)
    chromium="$(node -e "console.log(require('playwright').chromium.executablePath())")"
    if [[ ! -x "$chromium" ]]; then
      echo "Playwright Chromium not found; run: npx playwright install chromium" >&2
      exit 1
    fi
    profile="$root/build/chrome-profile"
    mkdir -p "$profile/Default"
    # Close a previous test window so the new build is loaded (and so the
    # profile edit below isn't overwritten when that window quits).
    if pkill -f -- "--user-data-dir=$profile"; then
      while pgrep -f -- "--user-data-dir=$profile" >/dev/null; do sleep 0.2; done
    fi
    # An unpacked extension's id is derived from its path. Pin it to the
    # toolbar: a fresh profile hides it behind the puzzle-piece menu.
    ext_id="$(python3 - "$dist" "$profile/Default/Preferences" <<'EOF'
import hashlib, json, os, sys
dist, prefs = sys.argv[1], sys.argv[2]
ext_id = "".join(chr(ord("a") + int(c, 16))
                 for c in hashlib.sha256(dist.encode()).hexdigest()[:32])
d = {}
if os.path.exists(prefs):
    with open(prefs) as f:
        d = json.load(f)
ext = d.setdefault("extensions", {})
pinned = ext.setdefault("pinned_extensions", [])
if ext_id not in pinned:
    pinned.append(ext_id)
with open(prefs, "w") as f:
    json.dump(d, f)
print(ext_id)
EOF
)"
    echo "Launching Chromium with $dist loaded (profile: $profile)"
    # No start URL: Chrome ignores chrome:// pages given on the command line
    # and blocks the extension's own page (it isn't loaded yet at that point).
    "$chromium" \
      --user-data-dir="$profile" \
      --load-extension="$dist" \
      --disable-extensions-except="$dist" \
      --no-first-run --no-default-browser-check >/dev/null 2>&1 &
    disown
    echo "Click the pencil icon in the toolbar to open the notepad."
    ;;
  *)
    echo "usage: $0 [chrome|test]" >&2
    exit 2
    ;;
esac
