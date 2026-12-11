# Test locally

Must have Node.js and npm installed on your machine. In the root of the project run

    npm install

# Firefox

    npm run firefox

builds and opens `about:debugging` in Firefox with the path to `dist/manifest.json` on the clipboard.
Click Load Temporary Add-on, then Cmd+Shift+G and paste. Release Firefox only keeps signed add-ons, so
it is removed when Firefox quits; after a rebuild, click its Reload button.

    npm run firefox:test

builds and launches a separate Firefox (via web-ext) with the extension already loaded. It reloads the
extension whenever `dist` changes, so running `npm run build` in another terminal is picked up. Ctrl+C quits.

# Chrome

    npm run chrome

builds and opens `chrome://extensions` with the `dist` path on the clipboard. The first time, turn on
Developer mode, click Load unpacked, then Cmd+Shift+G and paste. After that, rerun it and click the
extension's reload arrow.

    npm run chrome:test

builds and launches a separate Chromium with the extension already loaded, so there is nothing to click.

# Store screenshots

    npm run promo

makes the Chrome Web Store and Firefox Add-ons screenshots and promo tiles in build/promo (see [docs/promo.md](docs/promo.md)).

# Submitting to Firefox Add-ons

    npm run submit:firefox -- --dry-run
    npm run submit:firefox

checks the AMO credentials in `.env` (`FIREFOX_ISSUER`, `FIREFOX_API_KEY`) and that the `manifest.json` version is new, builds, lints, packages the extension and source zips into build/firefox-submit, then (without `--dry-run`) uploads a listed version for Mozilla's review. Bump `version` in `manifest.json` first. Claude Code has a matching `firefox-submit` skill in .claude/skills.

# Submitting to the Chrome Web Store

    npm run submit:chrome -- --dry-run
    npm run submit:chrome
    npm run submit:chrome -- --status

uses the Chrome Web Store API with a service account (`CHROME_PUBLISHER_ID`, `CHROME_EXTENSION_ID` and `CHROME_SERVICE_ACCOUNT_KEY`, the path to its JSON key, in `.env`). It checks that the `manifest.json` version is newer than the store's, builds, zips `dist/` into build/chrome-submit, then (without `--dry-run`) uploads it and submits it for review. `--status` shows what is published and what is in review. Claude Code has a matching `chrome-submit` skill in .claude/skills.
