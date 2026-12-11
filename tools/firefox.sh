#!/usr/bin/env bash
# Build the extension and get it into Firefox.
#
#   npm run firefox        build, then open about:debugging in your Firefox with the path
#                          to dist/manifest.json on the clipboard. Release Firefox only
#                          installs signed add-ons for good, so this is a temporary add-on:
#                          click "Load Temporary Add-on...", Cmd+Shift+G, Cmd+V, Enter, Open.
#                          It stays until Firefox quits; after a rebuild, click its Reload.
#   npm run firefox:test   build, then launch Firefox with web-ext in its own profile
#                          (build/firefox-profile) with the extension loaded, so nothing has
#                          to be clicked. It reloads the extension whenever dist changes, so
#                          `npm run build` in another terminal is picked up. Ctrl+C to quit.
set -euo pipefail

cd "$(dirname "$0")/.."
root="$(pwd)"
dist="$root/dist"
mode="${1:-firefox}"

npm run build

case "$mode" in
  firefox)
    printf '%s' "$dist/manifest.json" | pbcopy
    # Not `open -a Firefox URL`: it escapes the # to %23 and Firefox rejects
    # the address. The binary hands the URL to the running Firefox as is.
    /Applications/Firefox.app/Contents/MacOS/firefox \
      "about:debugging#/runtime/this-firefox" >/dev/null 2>&1 &
    disown
    cat <<EOF

Built: $dist  (manifest path copied to the clipboard)

Click "Load Temporary Add-on...", press Cmd+Shift+G, Cmd+V, Enter, then Open.
Already loaded: click Reload on the Notepad Extension card.
EOF
    ;;
  test)
    profile="$root/build/firefox-profile"
    mkdir -p "$profile"
    # Close a test Firefox left over from an earlier run (it would otherwise
    # grab the new launch and keep the old build).
    if pkill -f -- "-profile $profile"; then
      while pgrep -f -- "-profile $profile" >/dev/null; do sleep 0.2; done
    fi
    # Firefox hides new add-ons behind the puzzle-piece menu. Put the button
    # on the toolbar, in this test build only (the profile then remembers it).
    python3 - "$dist/manifest.json" <<'EOF'
import json, sys
p = sys.argv[1]
m = json.load(open(p))
m.setdefault("action", {})["default_area"] = "navbar"
json.dump(m, open(p, "w"), indent=2)
EOF
    echo "Click the pencil icon in the toolbar to open the notepad. Ctrl+C here quits."
    exec npx web-ext run \
      --source-dir "$dist" \
      --firefox-profile "$profile" --keep-profile-changes \
      --start-url "about:debugging#/runtime/this-firefox"
    ;;
  *)
    echo "usage: $0 [firefox|test]" >&2
    exit 2
    ;;
esac
