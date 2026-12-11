// The shot list for the store images (docs/promo.md): demo notes, variants, shots, captions and
// the store sizes. Everything tools/promo/make.sh renders comes from this file.
//
// Copy rules (checked by check.mjs): captions stay true to the extension. No prices, rankings or
// reviews ("free", "best", "#1", ...), no features it doesn't have, no real personal data in notes.

// --- demo notes ----------------------------------------------------------------------------
// Seeded into the fake browser.storage.local under the extension's own keys (src/Popup.tsx).
// The editor is TipTap with paragraphs, bold, italic, underline, strike, code and links only
// (src/components/TextEditorPanel.tsx): no headings or lists, so lists are plain lines.
const p = (...lines) => lines.map((l) => `<p>${l}</p>`).join("");

export const NOTES = [
  {
    id: 1,
    title: "Team sync — Thursday",
    content: p(
      "<strong>Team sync</strong> · Thursday 10:00",
      "",
      "<strong>Decisions</strong>",
      "– Ship the onboarding redesign on <u>Monday the 14th</u>",
      "– Keep the old settings page for one more release",
      "",
      "<strong>Action items</strong>",
      "– Priya: final copy for the welcome screen",
      "– Marco: check the <code>signup_v2</code> flag in staging",
      "– Me: write up the release notes draft",
      "",
      "<em>Next sync: Thursday, same time.</em>",
    ),
  },
  {
    id: 2,
    title: "Groceries",
    content: p(
      "<strong>Market</strong>",
      "☐ Lemons (4)",
      "☐ Fresh basil",
      "☐ Parmesan, the good one",
      "<s>☐ Spaghetti</s> already have some",
      "",
      "<strong>Pharmacy</strong>",
      "☐ Sunscreen SPF 50",
      "☐ Plasters",
    ),
  },
  {
    id: 3,
    title: "Reading list",
    content: p(
      "<strong>To read</strong>",
      "",
      '→ <a href="https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions" target="_blank">WebExtensions guide on MDN</a>',
      '→ <a href="https://en.wikipedia.org/wiki/Pomodoro_Technique" target="_blank">The Pomodoro Technique</a>',
      '→ <a href="https://en.wikipedia.org/wiki/Zettelkasten" target="_blank">How a Zettelkasten works</a>',
      "",
      "<strong>Books</strong>",
      "– <em>The Design of Everyday Things</em>",
      "– <em>A Philosophy of Software Design</em>",
    ),
  },
  {
    id: 4,
    title: "Lemon pasta",
    content: p(
      "<strong>Lemon pasta</strong> · serves 2 · 20 min",
      "",
      "<strong>You need</strong>",
      "200 g spaghetti, 1 lemon (zest and juice), 40 g butter, 50 g parmesan, black pepper",
      "",
      "<strong>Method</strong>",
      "1. Cook the pasta in well <em>salted</em> water. Keep a cup of the water.",
      "2. Melt the butter, add the zest and a splash of pasta water.",
      "3. Toss in the pasta and parmesan, then the juice. <strong><u>Don't let it boil.</u></strong>",
      "4. <s>Add cream</s> No cream needed: the pasta water makes it silky.",
    ),
  },
  {
    id: 5,
    title: "Trip to Lisbon",
    content: p(
      "<strong>Flights</strong> booked, check-in opens Friday",
      "– Tram 28 early in the morning",
      "– Pastéis in Belém",
      "– Sunset at Miradouro da Senhora do Monte",
    ),
  },
  {
    id: 6,
    title: "Gift ideas",
    content: p("– Dad: a good bread knife", "– Sam: climbing chalk bag", "– Ana: the plant book she mentioned"),
  },
  {
    id: 7,
    title: "Side project ideas",
    content: p("– A recipe scaler", "– Habit tracker that fits in a popup", "– Bookmarklet for quick quotes"),
  },
];

// --- variants ------------------------------------------------------------------------------
// A variant is a set of localStorage keys (and the page's prefers-color-scheme) seeded before
// the popup loads, plus the popup size that setting gives (src/index.css --popup-width/height).
// `make.sh` renders every shot once per variant in DEFAULT_VARIANTS (or VARIANTS=a,b) into
// build/promo/<store>/<variant>/. To add one, list it here.
export const VARIANTS = {
  // src/main.tsx: ThemeProvider storageKey "vite-ui-theme" (dark | light | system)
// src/components/density-provider.tsx: "notepad-density" (compact | default | large)
  dark: { colorScheme: "dark", localStorage: { "vite-ui-theme": "dark" } },
  light: { colorScheme: "light", localStorage: { "vite-ui-theme": "light" } },
  compact: {
    colorScheme: "light",
    localStorage: { "vite-ui-theme": "light", "notepad-density": "compact" },
    popup: { w: 620, h: 420 },
  },
};
export const DEFAULT_VARIANTS = ["dark", "light", "compact"];

// For the composed frames (store art); their background follows the variant's colour scheme.
export const BRAND = {
  name: "Notepad Extension",
  tagline: "Quick notes in your browser toolbar",
  points: ["Rich text", "Drag to reorder", "Saves as you type"],
};

// --- shots ---------------------------------------------------------------------------------
// NN-name: the order is the store order (Chrome shows at most 5; the first one sells it).
//   select   the note that is open (notepad-selected-note-id)
//   notes    note ids, in sidebar order (default: all of NOTES in order)
//   storage  extra localStorage keys for this shot only (merged over the variant's)
//   act      what to do once the popup is up: steps run by capture.mjs (see there)
//   title / sub   the caption
export const SHOTS = [
  {
    name: "01-notes",
    select: 1,
    title: "Notes one click away",
    sub: "Jot things down without leaving the page you are on",
    act: [{ blur: true }],
  },
  {
    name: "02-formatting",
    select: 4,
    title: "Format as you type",
    sub: "Bold, italic, underline, strikethrough, code and links",
    act: [{ dblclick: { selector: ".ProseMirror u", text: "boil" } }],
  },
  {
    name: "03-reorder",
    select: 2,
    title: "Drag to reorder",
    sub: "Put the notes you use most first",
    act: [{ blur: true }, { drag: { from: "Lemon pasta", over: "Team sync — Thursday" } }],
  },
  {
    name: "04-links",
    select: 3,
    title: "Keep links with your notes",
    sub: "Add a link to any word and open it later",
    // the cursor inside a link opens its Open / Remove bubble
    act: [{ click: ".ProseMirror a >> text=WebExtensions" }],
  },
  {
    name: "05-organise",
    select: 5,
    title: "Rename and tidy up",
    sub: "Every note is saved in your browser as you type",
    act: [{ blur: true }, { rename: { note: "Trip to Lisbon", value: "Lisbon in May" } }],
  },
];

// --- store outputs -------------------------------------------------------------------------
// Chrome Web Store (developer.chrome.com/docs/webstore/images): 1-5 screenshots, 1280x800 or
// 640x400 (it shows them at 640x400; 1280x800 is preferred), square corners, full bleed; small promo tile 440x280; marquee 1400x560; store icon
// 128x128 PNG with the art in the middle 96x96.
// Firefox AMO (extensionworkshop.com, "Create an appealing listing"): screenshots shown at up to
// 1280x800, other sizes 1.6:1; listing icon 32x32 / 64x64.
export const STORES = {
  chrome: {
    screenshots: { w: 1280, h: 800, max: 5 },
    art: [
      { file: "small-promo-440x280.png", w: 440, h: 280, layout: "tile" },
      { file: "marquee-1400x560.png", w: 1400, h: 560, layout: "marquee" },
    ],
    icons: [{ file: "store-icon-128.png", size: 128, art: 96 }],
  },
  firefox: {
    screenshots: { w: 1280, h: 800, max: 10 },
    art: [],
    icons: [
      { file: "icon-64.png", size: 64, art: 64 },
      { file: "icon-32.png", size: 32, art: 32 },
    ],
  },
};

// The popup's default size (src/index.css :root --popup-width/height). A variant with another
// size setting gives its own `popup`.
export const POPUP = { w: 800, h: 528 };
export const popupSize = (variant) => VARIANTS[variant]?.popup || POPUP;
