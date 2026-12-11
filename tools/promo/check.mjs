// Check the promo output: every expected file is there at its exact size, nothing extra, and the
// captions follow the copy rules (docs/promo.md). Exits non-zero on any failure.
//   node tools/promo/check.mjs          (make.sh runs it last; env: OUT, VARIANTS)
import fs from "node:fs";
import path from "node:path";
import { SHOTS, STORES, BRAND, DEFAULT_VARIANTS } from "./shots.mjs";
import { env, pngSize } from "./lib.mjs";

const E = env();
const variants = E.variants || DEFAULT_VARIANTS;
const errors = [];
const expected = new Map(); // relative path -> "WxH"

for (const v of variants) {
  SHOTS.forEach((s, i) => {
    expected.set(`clean/${v}/${s.name}.png`, "1280x800");
    for (const [store, S] of Object.entries(STORES)) {
      if (i < S.screenshots.max) expected.set(`${store}/${v}/screenshots/${s.name}.png`, `${S.screenshots.w}x${S.screenshots.h}`);
    }
  });
  for (const [store, S] of Object.entries(STORES)) for (const a of S.art) expected.set(`${store}/${v}/${a.file}`, `${a.w}x${a.h}`);
}
for (const [store, S] of Object.entries(STORES)) for (const i of S.icons) expected.set(`${store}/${i.file}`, `${i.size}x${i.size}`);

for (const [rel, size] of expected) {
  const file = path.join(E.out, rel);
  if (!fs.existsSync(file)) { errors.push(`missing ${rel}`); continue; }
  const { w, h } = pngSize(file);
  if (`${w}x${h}` !== size) errors.push(`${rel} is ${w}x${h}, not ${size}`);
}
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
if (fs.existsSync(E.out)) {
  for (const f of walk(E.out)) {
    const rel = path.relative(E.out, f);
    if (!expected.has(rel) && !rel.endsWith(".DS_Store")) errors.push(`unexpected ${rel} (a shot renamed or removed? run make.sh without ONLY)`);
  }
}

// Store counts: Chrome takes 1-5 screenshots, AMO has no hard cap here.
if (SHOTS.length > STORES.chrome.screenshots.max) console.log(`check: note: Chrome takes ${STORES.chrome.screenshots.max} screenshots; ${SHOTS.slice(5).map((s) => s.name).join(", ")} go to Firefox only`);
const names = SHOTS.map((s) => s.name);
if (new Set(names).size !== names.length) errors.push("two shots have the same name");
for (const n of names) if (!/^\d\d-[a-z0-9-]+$/.test(n)) errors.push(`shot name ${n} is not NN-name`);

// Copy rules: no price, ranking or review claims; captions short enough for one line at 1280x800.
const NO_CLAIMS = /(^|[^a-z])(free|best|top|#1|number one|sale|discount|award|rated|download now)([^a-z]|$)/i;
const copy = [...SHOTS.flatMap((s) => [[`${s.name} title`, s.title, 34], [`${s.name} sub`, s.sub, 64]]),
  ["BRAND.name", BRAND.name, 24], ["BRAND.tagline", BRAND.tagline, 44]];
for (const [label, text, max] of copy) {
  if (!text) { errors.push(`${label} is empty`); continue; }
  if (text.length > max) errors.push(`${label} is ${text.length} characters (max ${max}): "${text}"`);
  const m = text.match(NO_CLAIMS);
  if (m) errors.push(`${label} says "${m[2]}" (no price or ranking claims): "${text}"`);
}

if (errors.length) {
  for (const e of errors) console.log(`FAILED: ${e}`);
  process.exit(1);
}
console.log(`check: ${expected.size} images OK (${variants.join(", ")}) in ${E.out}`);
