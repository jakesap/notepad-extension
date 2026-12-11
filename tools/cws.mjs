// Chrome Web Store API v2 calls for tools/chrome-submit.sh, authenticated as a service account.
//
//   node tools/cws.mjs check <version>   exit 1 unless <version> is newer than the store's (read-only)
//   node tools/cws.mjs status            print the item's store state (read-only)
//   node tools/cws.mjs status --json     the raw fetchStatus response
//   node tools/cws.mjs upload <zip>      upload a new package (draft; not yet submitted)
//   node tools/cws.mjs publish           submit the uploaded package for review
//
// Reads CHROME_PUBLISHER_ID, CHROME_EXTENSION_ID and CHROME_SERVICE_ACCOUNT_KEY (path to the
// service account's JSON key) from the environment. Docs:
// https://developer.chrome.com/docs/webstore/using-api
import crypto from 'node:crypto';
import fs from 'node:fs';

const { CHROME_PUBLISHER_ID: publisher, CHROME_EXTENSION_ID: item, CHROME_SERVICE_ACCOUNT_KEY: keyPath } = process.env;
if (!publisher || !item || !keyPath) {
  console.error('CHROME_PUBLISHER_ID, CHROME_EXTENSION_ID and CHROME_SERVICE_ACCOUNT_KEY must be set (see .env)');
  process.exit(2);
}
const key = JSON.parse(fs.readFileSync(keyPath, 'utf8'));
const base = 'https://chromewebstore.googleapis.com';
const itemPath = `publishers/${publisher}/items/${item}`;

async function token() {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const body = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({
    iss: key.client_email,
    scope: 'https://www.googleapis.com/auth/chromewebstore',
    aud: key.token_uri ?? 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 600,
  })}`;
  const jwt = `${body}.${crypto.sign('RSA-SHA256', Buffer.from(body), key.private_key).toString('base64url')}`;
  const r = await fetch(key.token_uri ?? 'https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt }),
  });
  const j = await r.json();
  if (!r.ok) fail(`token exchange: HTTP ${r.status} ${j.error_description ?? j.error ?? ''}`);
  return j.access_token;
}

function fail(msg) {
  console.error(msg);
  process.exit(2);
}

async function call(method, url, body, headers = {}) {
  const r = await fetch(url, { method, body, headers: { Authorization: `Bearer ${await token()}`, ...headers } });
  const text = await r.text();
  let json;
  try { json = JSON.parse(text); } catch { json = { raw: text }; }
  if (!r.ok) fail(`${method} ${url.replace(base, '')}: HTTP ${r.status} ${json.error?.message ?? text}`);
  return json;
}

const status = () => call('GET', `${base}/v2/${itemPath}:fetchStatus`);
const [cmd, arg] = process.argv.slice(2);

if (cmd === 'check') {
  // Exit 1 unless <version> is newer than every version the store has published or in review.
  if (!arg) fail('usage: node tools/cws.mjs check <version>');
  const s = await status();
  console.log(summary(s));
  const known = [s.publishedItemRevisionStatus, s.submittedItemRevisionStatus]
    .flatMap((r) => r?.distributionChannels ?? []).map((c) => c.crxVersion);
  const cmp = (a, b) => {
    const pa = a.split('.').map(Number), pb = b.split('.').map(Number);
    for (let i = 0; i < 4; i++) if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) - (pb[i] ?? 0);
    return 0;
  };
  const higher = known.find((v) => cmp(arg, v) <= 0);
  if (higher) {
    console.error(`Version ${arg} is not newer than ${higher} on the Chrome Web Store: bump "version" in manifest.json.`);
    process.exit(1);
  }
  if (s.submittedItemRevisionStatus) {
    console.error('A submission is already in review: wait for it, or cancel it in the dashboard.');
    process.exit(1);
  }
} else if (cmd === 'status') {
  const s = await status();
  console.log(arg === '--json' ? JSON.stringify(s, null, 2) : summary(s));
} else if (cmd === 'upload') {
  if (!arg) fail('usage: node tools/cws.mjs upload <zip>');
  let r = await call('POST', `${base}/upload/v2/${itemPath}:upload`, fs.readFileSync(arg), { 'Content-Type': 'application/zip' });
  console.log(`upload: ${r.uploadState ?? JSON.stringify(r)}`);
  for (let i = 0; r.uploadState === 'IN_PROGRESS' && i < 30; i++) {
    await new Promise((res) => setTimeout(res, 2000));
    r = await status();
    r.uploadState = r.lastAsyncUploadState ?? r.uploadState;
    console.log(`upload: ${r.uploadState}`);
  }
  if (r.uploadState !== 'SUCCEEDED') fail(`upload did not succeed: ${JSON.stringify(r)}`);
} else if (cmd === 'publish') {
  const r = await call('POST', `${base}/v2/${itemPath}:publish`);
  console.log(`publish: ${r.state ?? JSON.stringify(r)}`);
} else {
  fail('usage: node tools/cws.mjs status [--json] | upload <zip> | publish');
}

// One-line-per-revision view of fetchStatus; falls back to the raw JSON for fields it doesn't know.
function summary(s) {
  const lines = [`Chrome Web Store item ${item}`];
  const rev = (name, r) => r && lines.push(`  ${name}: ${r.state ?? '?'}${(r.distributionChannels ?? []).map((c) => ` v${c.crxVersion}`).join('')}`);
  rev('published', s.publishedItemRevisionStatus);
  rev('submitted', s.submittedItemRevisionStatus);
  if (s.lastAsyncUploadState) lines.push(`  last upload: ${s.lastAsyncUploadState}`);
  if (lines.length === 1) lines.push(JSON.stringify(s, null, 2));
  return lines.join('\n');
}
