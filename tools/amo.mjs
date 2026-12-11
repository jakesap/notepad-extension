// Read-only checks against addons.mozilla.org for tools/firefox-submit.sh.
//
//   node tools/amo.mjs check <version>   verify the credentials, print the add-on's
//                                        versions, and exit 1 if <version> already exists
//   node tools/amo.mjs status <version>  print the review status of <version>
//
// Reads FIREFOX_ISSUER (JWT issuer) and FIREFOX_API_KEY (JWT secret) from the environment.
import crypto from 'node:crypto';
import fs from 'node:fs';

const iss = process.env.FIREFOX_ISSUER;
const secret = process.env.FIREFOX_API_KEY;
if (!iss || !secret) {
  console.error('FIREFOX_ISSUER and FIREFOX_API_KEY must be set (see .env)');
  process.exit(2);
}

const manifest = JSON.parse(fs.readFileSync(new URL('../manifest.json', import.meta.url), 'utf8'));
const guid = encodeURIComponent(manifest.browser_specific_settings.gecko.id);
const [cmd, version] = process.argv.slice(2);

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
function jwt() {
  const now = Math.floor(Date.now() / 1000);
  const body = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ iss, jti: crypto.randomUUID(), iat: now, exp: now + 60 })}`;
  return `${body}.${crypto.createHmac('sha256', secret).update(body).digest('base64url')}`;
}
async function get(path) {
  const r = await fetch(`https://addons.mozilla.org/api/v5${path}`, { headers: { Authorization: `JWT ${jwt()}` } });
  const json = await r.json().catch(() => null);
  if (!r.ok) {
    console.error(`AMO ${path}: HTTP ${r.status} ${json?.detail ?? ''}`);
    process.exit(2);
  }
  return json;
}

const addon = await get(`/addons/addon/${guid}/`);
const versions = (await get(`/addons/addon/${guid}/versions/?filter=all_with_unlisted&page_size=50`)).results;

if (cmd === 'check') {
  console.log(`AMO: ${addon.slug} (${addon.status}), live ${addon.current_version?.version}`);
  console.log(`Versions: ${versions.slice(0, 6).map((v) => `${v.version} (${v.channel})`).join(', ')}`);
  if (versions.some((v) => v.version === version)) {
    console.error(`Version ${version} is already on AMO: bump "version" in manifest.json.`);
    process.exit(1);
  }
} else if (cmd === 'status') {
  const v = versions.find((x) => x.version === version);
  if (!v) {
    console.log(`${version}: not on AMO`);
    process.exit(1);
  }
  console.log(`${version} (${v.channel}): file status ${v.file?.status}, live version ${addon.current_version?.version}`);
  console.log(`https://addons.mozilla.org/en-US/developers/addon/${addon.slug}/versions`);
} else {
  console.error('usage: node tools/amo.mjs check|status <version>');
  process.exit(2);
}
