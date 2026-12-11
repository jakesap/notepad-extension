# Promo: store screenshots and promo art (`tools/promo/`)

One command makes every image the Chrome Web Store and Firefox Add-ons (AMO) listings ask for.
The screenshots are the **real popup** (the built `dist/`, its own code, styles and fonts) filled
with demo notes, never mocked up, so they can be rebuilt after every release.

```sh
npm run promo                        # everything: build, capture, compose, check (about 15 s)
tools/promo/make.sh shots            # build and capture only ($WORK/raw/)
tools/promo/make.sh store            # compose the store images from the captures
tools/promo/make.sh check            # sizes, counts and caption rules only
ONLY=03 NO_BUILD=1 tools/promo/make.sh   # one shot while staging it (skips the art and the check)
VARIANTS=dark,light tools/promo/make.sh  # every shot once per variant (default: dark)
REF=v2.2.0 tools/promo/make.sh       # capture another commit (git archive, built in $WORK/src)
```

Needs node + npm and Playwright's Chromium (`npm install`, then `make.sh` runs
`npx playwright install chromium` once; the browser lives in `~/Library/Caches/ms-playwright`).
Everything runs headless and offline: no window opens, no server is started, nothing is uploaded.
Scratch files go to `$WORK` (default `$TMPDIR/notepad-promo`).

## Output (`build/promo/`, gitignored)

| File | Size | Where it goes |
|---|---|---|
| `chrome/<variant>/screenshots/NN-name.png` | 1280×800 | Chrome Web Store → Store listing → **Screenshots** (1 to 5; the first five shots) |
| `chrome/<variant>/small-promo-440x280.png` | 440×280 | Chrome Web Store **small promo tile** |
| `chrome/<variant>/marquee-1400x560.png` | 1400×560 | Chrome Web Store **marquee promo tile** |
| `chrome/store-icon-128.png` | 128×128 | Chrome Web Store icon: the logo at 96×96 with a 16 px transparent edge, as Google asks |
| `firefox/<variant>/screenshots/NN-name.png` | 1280×800 | addons.mozilla.org → Edit listing → **Screenshots** |
| `firefox/icon-64.png`, `icon-32.png` | 64×64, 32×32 | AMO listing icon (it otherwise takes the manifest's) |
| `clean/<variant>/NN-name.png` | 1280×800 | the bare popup, no caption: for a listing that adds its own text, press, a website |

`<variant>` is `dark` unless `VARIANTS` says otherwise. Store requirements, as checked in December 2026:

- **Chrome Web Store** ([images](https://developer.chrome.com/docs/webstore/images)): 1 to 5
  screenshots at 1280×800 or 640×400 (it shows them at 640×400, so 1280×800 stays sharp), square
  corners, full bleed; small promo tile 440×280; marquee 1400×560; 128×128 PNG icon.
- **Firefox AMO** ([Create an appealing listing](https://extensionworkshop.com/documentation/develop/create-an-appealing-listing/)):
  screenshots are shown at up to 1280×800, so capture at 1280×800 (other sizes at 1.6:1); icons
  32×32 and 64×64. AMO has no promo tiles.

The popup itself is 800×500 (`#popup` in `index.html`), the same 1.6:1 as the store screenshots,
so a clean screenshot is the popup drawn at 1.6×, pixel for pixel, with no scaling.

## How it works

- **`make.sh`** builds the extension (`npm run build`; `REF=` builds a `git archive` snapshot in
  `$WORK/src` instead, so unreleased work stays out of the listing), then runs the three steps.
- **`capture.mjs`** opens `dist/index.html` in headless Chromium as an ordinary page. Playwright
  serves `dist/` from a made-up origin (`http://notepad.promo`) by routing requests, so there is
  no server to start or stop, and every other request is blocked. Before the page's scripts run,
  an init script seeds `localStorage` (the theme, any variant keys) and defines a
  memory-backed `browser.storage.local` holding the demo notes. `webextension-polyfill` accepts
  it because it sees `chrome.runtime.id` and a plain `browser` object. Each shot then runs its
  steps (click, double-click, drag, rename) and is captured twice: at 2× (1600×1000, the source of
  the composed frames) and at 1.6× (exactly 1280×800, the clean screenshot).
- **`compose.mjs`** renders `template.html` at each output's exact size with the capture laid in,
  and screenshots it. Layouts: `shot` (caption over the popup), `tile`, `marquee` and `icon`. The
  type is the system font (SF Pro on a Mac); nothing is fetched.
- **`check.mjs`** fails when an expected image is missing, has the wrong size or an extra file is
  left over, a shot name isn't `NN-name`, or a caption breaks the copy rules below.

Why a shimmed page and not the installed extension: loading an unpacked extension needs a
persistent Chromium profile and its popup can't be opened by URL in headless mode, while the popup
is plain React with only `storage` as its extension API. Shimming that one API runs the real
popup code the same way every time, at any pixel density, with demo notes instead of yours.

## Adding or changing a shot

Everything is in `tools/promo/shots.mjs`:

- **`NOTES`**: the demo notes (`id`, `title`, `content` as TipTap HTML). The editor has paragraphs,
  bold, italic, underline, strike, code and links only, so lists are plain lines. Keep them
  realistic and invented: no real names, addresses or anything personal.
- **`SHOTS`**: one entry per screenshot, in store order (Chrome shows the first five, and the first
  one sells the extension). `select` is the open note, `notes` (optional) the sidebar's notes in
  order, `storage` extra `localStorage` keys for that shot, `title` / `sub` the caption, and `act`
  the steps after load: `blur`, `click: selector`, `dblclick: {selector, text}`,
  `fill: {selector, value}`, `hover: noteTitle`, `drag: {from, over}` (a drag caught halfway, with
  the drag image drawn in) and `rename: {note, value}`. New steps go in `STEPS` in `capture.mjs`.
- Stage it with `ONLY=06 NO_BUILD=1 tools/promo/make.sh` and look at
  `build/promo/chrome/dark/screenshots/06-*.png`, then run `npm run promo` once more so the check
  sees the whole set.

## Variants: themes and density

A variant is a set of `localStorage` keys (plus the page's `prefers-color-scheme`) seeded before
the popup loads, listed in `VARIANTS` in `shots.mjs`: `dark` (`vite-ui-theme=dark`, the look the
popup has today and the default), `light` (`vite-ui-theme=light`) and `compact`. When a light or
compact mode lands, set its real key in its variant (the `compact` entry holds a placeholder key,
`notepad-density`, until then) and run `VARIANTS=dark,light,compact npm run promo`: every shot is
rendered once per variant into its own folder, and the composed frames follow the variant's colour
scheme. A shot that should only ever show one look can set its own `storage` keys instead.

## Rules for the copy

Captions and the brand line (`BRAND`) must stay true to the extension. Don't mention prices,
rankings or reviews (`check.mjs` rejects "free", "best", "top", "#1", "sale", "rated" ...), and don't
show features it doesn't have: if a feature changes (sync, export, themes), update the captions.
Notes are saved in `browser.storage.local`, on this device only, so don't say they sync.
Titles stay within 34 characters and subtitles within 64, so each fits on one line.
