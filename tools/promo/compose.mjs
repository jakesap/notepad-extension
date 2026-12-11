// Compose the store images from the captures: template.html rendered at each output's exact size.
//   node tools/promo/compose.mjs        (make.sh runs it after capture.mjs; env: OUT, WORK, ONLY, VARIANTS)
// Output in $OUT (build/promo/), see docs/promo.md for where each file goes.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { SHOTS, VARIANTS, DEFAULT_VARIANTS, STORES, BRAND, popupSize } from "./shots.mjs";
import { env, wanted } from "./lib.mjs";

const E = env();
const HERE = path.dirname(new URL(import.meta.url).pathname);
const TEMPLATE = pathToFileURL(path.join(HERE, "template.html")).href;
const LOGO = pathToFileURL(path.join(E.repo, "public/logo.png")).href;
const variants = E.variants || DEFAULT_VARIANTS;

if (!E.only) fs.rmSync(E.out, { recursive: true, force: true }); // a full run starts clean (check.mjs counts)

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 100, height: 100 }, deviceScaleFactor: 1 });
page.on("pageerror", (e) => { throw e; });

async function render(file, d) {
  await page.setViewportSize({ width: d.w, height: d.h });
  await page.goto(TEMPLATE);
  await page.evaluate((d) => window.render(d), d);
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((i) => (i.complete ? null : new Promise((r) => { i.onload = i.onerror = r; }))));
    if ([...document.images].some((i) => !i.naturalWidth)) throw new Error("an image did not load");
  });
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await page.screenshot({ path: file, omitBackground: d.layout === "icon" });
}

try {
  for (const variant of variants) {
    const raw = path.join(E.work, "raw", variant);
    const scheme = VARIANTS[variant]?.colorScheme || "dark";
    const { w: pw, h: ph } = popupSize(variant);
    const aspect = pw / ph;
    const shots = SHOTS.filter((s) => wanted(E.only, s.name));
    for (const shot of shots) {
      const src = path.join(raw, `${shot.name}.png`);
      if (!fs.existsSync(src)) throw new Error(`no capture ${src} (run capture.mjs)`);
      // the clean screenshot: the popup large on the plain background, no caption (press, website)
      await render(path.join(E.out, "clean", variant, `${shot.name}.png`), {
        layout: "clean", w: 1280, h: 800, scheme, aspect, shot: pathToFileURL(src).href,
      });
      for (const [store, S] of Object.entries(STORES)) {
        if (SHOTS.indexOf(shot) >= S.screenshots.max) continue;
        const { w, h } = S.screenshots;
        const file = path.join(E.out, store, variant, "screenshots", `${shot.name}.png`);
        await render(file, { layout: "shot", w, h, scheme, aspect, title: shot.title, sub: shot.sub, shot: pathToFileURL(src).href });
      }
      console.log(`compose: ${variant}/${shot.name}`);
    }
    if (E.only) continue;
    // promo tiles show the first shot
    const hero = pathToFileURL(path.join(raw, `${SHOTS[0].name}.png`)).href;
    for (const [store, S] of Object.entries(STORES)) {
      for (const a of S.art) {
        await render(path.join(E.out, store, variant, a.file), {
          layout: a.layout, w: a.w, h: a.h, scheme, aspect, shot: hero, logo: LOGO,
          name: BRAND.name, tagline: BRAND.tagline, points: BRAND.points,
        });
        console.log(`compose: ${store}/${variant}/${a.file}`);
      }
    }
  }
  if (!E.only) {
    for (const [store, S] of Object.entries(STORES)) {
      for (const i of S.icons) {
        await render(path.join(E.out, store, i.file), { layout: "icon", w: i.size, h: i.size, art: i.art, logo: LOGO });
        console.log(`compose: ${store}/${i.file}`);
      }
    }
  }
} finally {
  await browser.close();
}
