// Shared helpers for the promo scripts (docs/promo.md).
import fs from "node:fs";
import path from "node:path";

// The popup is served from the built dist/ through Playwright's request routing, at a made-up
// origin: no server process to start or leave running.
export const ORIGIN = "http://notepad.promo";

const TYPES = {
  ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png",
  ".svg": "image/svg+xml", ".json": "application/json", ".woff2": "font/woff2", ".ico": "image/x-icon",
};

export async function serveDist(context, dist) {
  await context.route(`${ORIGIN}/**`, async (route) => {
    let rel = decodeURIComponent(new URL(route.request().url()).pathname);
    if (rel === "/") rel = "/index.html";
    const file = path.join(dist, rel);
    if (!file.startsWith(dist) || !fs.existsSync(file)) return route.fulfill({ status: 404, body: "not found" });
    await route.fulfill({ status: 200, body: fs.readFileSync(file), contentType: TYPES[path.extname(file)] || "application/octet-stream" });
  });
  // anything else (a link's page, a font CDN) stays offline so a shot never depends on the network
  await context.route((url) => !url.href.startsWith(ORIGIN) && !url.protocol.startsWith("data"), (route) => route.abort());
}

// Width and height of a PNG, from its IHDR chunk.
export function pngSize(file) {
  const b = fs.readFileSync(file);
  if (b.toString("ascii", 1, 4) !== "PNG") throw new Error(`${file} is not a PNG`);
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}

export function env() {
  const repo = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
  const list = (v) => (v ? v.split(",").map((s) => s.trim()).filter(Boolean) : null);
  return {
    repo,
    out: process.env.OUT || path.join(repo, "build/promo"),
    work: process.env.WORK || path.join(process.env.TMPDIR || "/tmp", "notepad-promo"),
    dist: process.env.DIST || path.join(repo, "dist"),
    only: list(process.env.ONLY), // e.g. ONLY=02 or ONLY=02,04
    variants: list(process.env.VARIANTS),
  };
}

export const wanted = (only, name) => !only || only.some((o) => name.startsWith(o.padStart(2, "0")));
