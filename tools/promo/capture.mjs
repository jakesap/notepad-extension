// Capture the real popup (the built dist/) in headless Chromium, one shot at a time.
//   node tools/promo/capture.mjs        (make.sh runs it; env: DIST, WORK, ONLY, VARIANTS)
// Writes $WORK/raw/<variant>/NN-name.png (2x, 1600x1000: the source of the composed frames)
// and $WORK/raw/<variant>/NN-name@1280.png (1.6x, exactly 1280x800: the clean screenshots).
//
// The popup runs as a normal page with browser.storage shimmed in (see SHIM): the extension's
// own code, styles and fonts, but no extension install, so it runs the same headless every time.
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { NOTES, SHOTS, VARIANTS, DEFAULT_VARIANTS, POPUP } from "./shots.mjs";
import { ORIGIN, serveDist, env, wanted } from "./lib.mjs";

const E = env();

// Runs in the page before any of its scripts: localStorage seeds, then a memory-backed
// browser.storage.local. webextension-polyfill uses globalThis.browser as is when it is a plain
// object and chrome.runtime.id is set (node_modules/webextension-polyfill/dist/browser-polyfill.js).
function SHIM({ local, storage }) {
  localStorage.clear();
  for (const [k, v] of Object.entries(local)) localStorage.setItem(k, v);
  const data = JSON.parse(JSON.stringify(storage));
  const copy = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
  const area = {
    async get(keys) {
      if (keys == null) return copy(data);
      const out = {};
      if (typeof keys === "string") keys = [keys];
      if (Array.isArray(keys)) for (const k of keys) { if (k in data) out[k] = copy(data[k]); }
      else for (const [k, d] of Object.entries(keys)) out[k] = k in data ? copy(data[k]) : d;
      return out;
    },
    async set(items) { Object.assign(data, copy(items)); },
    async remove(keys) { for (const k of [].concat(keys)) delete data[k]; },
    async clear() { for (const k of Object.keys(data)) delete data[k]; },
  };
  const runtime = { id: "notepad-promo", getURL: (p) => new URL(p, location.origin).href };
  globalThis.browser = { runtime, storage: { local: area, sync: area } };
  globalThis.chrome = { runtime, storage: { local: area, sync: area } };
}

const item = (page, title) => page.locator('[data-sidebar="menu-item"]').filter({ hasText: title }).first();

// The steps a shot's `act` can use (shots.mjs).
const STEPS = {
  async blur(page) { await page.evaluate(() => document.activeElement?.blur()); },
  async click(page, sel) { await page.locator(sel).first().click(); },
  async dblclick(page, { selector, text }) { await page.locator(selector).filter({ hasText: text }).first().dblclick(); },
  async fill(page, { selector, value }) { await page.locator(selector).first().fill(value); },
  async hover(page, title) { await item(page, title).hover(); },
  // A drag caught halfway: the note lifted (dimmed) and the drop line above the target. Real
  // HTML5 drags can't be paused in a screenshot, so the events are dispatched by hand.
  async drag(page, { from, over }) {
    const a = await item(page, from).elementHandle();
    const b = await item(page, over).elementHandle();
    await page.evaluate(([a, b]) => {
      const dt = new DataTransfer();
      a.dispatchEvent(new DragEvent("dragstart", { bubbles: true, cancelable: true, dataTransfer: dt }));
      const r = b.getBoundingClientRect();
      b.dispatchEvent(new DragEvent("dragover", { bubbles: true, cancelable: true, dataTransfer: dt, clientX: r.left + 20, clientY: r.top + 2 }));
      // the drag image the browser draws under the cursor (not part of the page, so not in a screenshot)
      const ra = a.getBoundingClientRect();
      const ghost = a.cloneNode(true);
      ghost.style.cssText = `position:fixed; left:${ra.left + 28}px; top:${r.top - ra.height / 2 + 4}px; width:${ra.width - 28}px;
        list-style:none; opacity:0.95; pointer-events:none; z-index:99; border-radius:6px;
        background:hsl(var(--primary)); box-shadow:0 8px 22px rgba(0,0,0,0.45);`;
      document.body.appendChild(ghost);
    }, [a, b]);
    await page.mouse.move(POPUP.w - 10, POPUP.h - 10); // no hover highlight on the sidebar
  },
  // The in-place rename field, typed into but not confirmed.
  async rename(page, { note, value }) {
    await item(page, note).hover();
    await item(page, note).locator('button[aria-label="Rename note"]').click();
    await page.locator('[data-sidebar="menu-item"] input').fill(value);
  },
};

async function shoot(browser, variantName, shot, scale, file) {
  const v = VARIANTS[variantName];
  if (!v) throw new Error(`unknown variant ${variantName} (shots.mjs VARIANTS)`);
  const notes = shot.notes ? shot.notes.map((id) => NOTES.find((n) => n.id === id)) : NOTES;
  const context = await browser.newContext({
    viewport: { width: POPUP.w, height: POPUP.h },
    deviceScaleFactor: scale,
    colorScheme: v.colorScheme || "dark",
    reducedMotion: "reduce",
  });
  await serveDist(context, E.dist);
  await context.addInitScript(SHIM, {
    local: { ...v.localStorage, ...shot.storage },
    storage: { "notepad-data": notes, "notepad-selected-note-id": shot.select ?? notes[0].id },
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${ORIGIN}/index.html`);
  await page.locator(".ProseMirror").waitFor();
  await page.evaluate(() => document.fonts.ready);
  for (const step of shot.act || []) {
    const [k, arg] = Object.entries(step)[0];
    if (!STEPS[k]) throw new Error(`${shot.name}: unknown step "${k}"`);
    await STEPS[k](page, arg);
  }
  await page.waitForTimeout(600); // the 300 ms autosave spinner and dialog fade settle
  if (errors.length) throw new Error(`${shot.name}: page error: ${errors.join("; ")}`);
  await page.screenshot({ path: file, animations: "disabled", caret: "hide" });
  await context.close();
}

const variants = E.variants || DEFAULT_VARIANTS;
if (!fs.existsSync(path.join(E.dist, "index.html"))) throw new Error(`no build at ${E.dist} (npm run build)`);
const browser = await chromium.launch();
try {
  for (const variant of variants) {
    const dir = path.join(E.work, "raw", variant);
    fs.mkdirSync(dir, { recursive: true });
    for (const shot of SHOTS) {
      if (!wanted(E.only, shot.name)) continue;
      await shoot(browser, variant, shot, 2, path.join(dir, `${shot.name}.png`));
      await shoot(browser, variant, shot, 1.6, path.join(dir, `${shot.name}@1280.png`));
      console.log(`capture: ${variant}/${shot.name}`);
    }
  }
} finally {
  await browser.close();
}
