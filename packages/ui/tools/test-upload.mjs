// Checks of the upload-link route's rules, run against the real source (no server, no network): everything the visitor's
// browser could send is tried, with Dropbox and Turnstile replaced by in-memory stand-ins. From the repo root:
//   node packages/ui/tools/test-upload.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const require = createRequire(import.meta.url);
const ts = require(require.resolve("typescript", { paths: [path.resolve("apps/review"), path.resolve(".")] }));
const SRC = path.resolve("packages/ui/src/upload");
const out = fs.mkdtempSync(path.join(os.tmpdir(), "upload-test-"));
for (const f of ["handler", "rules", "dropbox", "turnstile", "limits"]) {
  const js = ts.transpileModule(fs.readFileSync(path.join(SRC, `${f}.ts`), "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  fs.writeFileSync(path.join(out, `${f}.mjs`), js.replace(/from "\.\/(\w+)"/g, 'from "./$1.mjs"'));
}
const load = (f) => import(pathToFileURL(path.join(out, `${f}.mjs`)).href + `?${Math.random()}`);

Object.assign(process.env, { UPLOAD_DROPBOX_APP_KEY: "k", UPLOAD_DROPBOX_APP_SECRET: "s", UPLOAD_DROPBOX_REFRESH_TOKEN: "r", TURNSTILE_SECRET_KEY: "t" });
let dropboxCalls = [], turnstileHostname = "site.test";
globalThis.fetch = async (url, init) => {
  url = String(url);
  if (url.includes("/oauth2/token")) return Response.json({ access_token: "a", expires_in: 14400 });
  if (url.includes("get_temporary_upload_link")) { const b = JSON.parse(init.body); dropboxCalls.push(b); return Response.json({ link: `https://up.test/${dropboxCalls.length}` }); }
  if (url.includes("siteverify")) return Response.json({ success: true, hostname: turnstileHostname });
  throw new Error(`unexpected fetch ${url}`);
};

const results = [];
const check = async (name, fn) => { try { await fn(); results.push(["PASS", name]); } catch (e) { results.push(["FAIL", `${name}: ${String(e.message).split("\n")[0]}`]); } };

const { createUploadLinkHandler } = await load("handler");
const { createLimiter } = await load("limits");
const { LINK_SECONDS } = await load("dropbox");
const post = (handler, body, { origin = "https://site.test", host = "site.test", ip = "203.0.113.5" } = {}) =>
  handler(new Request("https://site.test/api/photos/link", { method: "POST", headers: { "content-type": "application/json", ...(origin ? { origin } : {}), host, "x-forwarded-for": ip }, body: JSON.stringify(body) }));
const good = (n = 1, extra = {}) => ({ firstName: "Anne", token: "ok", files: Array.from({ length: n }, (_, i) => ({ name: `IMG_${i}.jpg`, size: 3_000_000 })), ...extra });

await check("a normal request gets one link per file, for a path the server built", async () => {
  dropboxCalls = [];
  const r = await post(createUploadLinkHandler({ site: "boat", open: true }), good(2, { source: "staff" }));
  assert.equal(r.status, 200);
  assert.equal((await r.json()).links.length, 2);
  assert.match(dropboxCalls[0].commit_info.path, /^\/boat\/staff\/\d{8}-\d{6}_Anne_IMG_0\.jpg$/);
});
await check("links last 30 minutes, not an hour", async () => {
  assert.equal(LINK_SECONDS, 1800);
  assert.equal(dropboxCalls[0].duration, 1800);
});
await check("a browser cannot choose the folder: path tricks in the file name stay inside it", async () => {
  dropboxCalls = [];
  await post(createUploadLinkHandler({ site: "bike", open: true }), good(1, { files: [{ name: "../../run/guests/x.jpg", size: 1000 }], source: "../run" }));
  const p = dropboxCalls[0].commit_info.path;
  assert.ok(p.startsWith("/bike/guests/") && !p.includes(".."), p);
});
await check("another website's form is refused; a missing or garbage Origin is refused, not a crash", async () => {
  const h = createUploadLinkHandler({ site: "boat", open: true });
  assert.equal((await post(h, good(), { origin: "https://evil.test" })).status, 403);
  assert.equal((await post(h, good(), { origin: null })).status, 403);
  assert.equal((await post(h, good(), { origin: "null" })).status, 403);
});
await check("wrong type, empty, too big, too many: each refused before any link or challenge", async () => {
  dropboxCalls = [];
  const h = createUploadLinkHandler({ site: "boat", open: true });
  for (const files of [[{ name: "run.exe", size: 100 }], [{ name: "a.jpg", size: 0 }], [{ name: "a.jpg", size: 41 * 1024 * 1024 }], Array.from({ length: 11 }, (_, i) => ({ name: `${i}.jpg`, size: 10 }))])
    assert.equal((await post(h, good(1, { files }))).status, 400);
  assert.equal(dropboxCalls.length, 0);
});
await check("a check solved for a different website is refused", async () => {
  turnstileHostname = "some-other-site.example";
  const r = await post(createUploadLinkHandler({ site: "boat", open: true }), good());
  turnstileHostname = "site.test";
  assert.equal(r.status, 403);
});
await check("a check for this site, even with a port in the host, is accepted", async () => {
  const r = await post(createUploadLinkHandler({ site: "boat", open: true }), good(1), { origin: "http://site.test:3000", host: "site.test:3000" });
  assert.equal(r.status, 200);
});
await check("one address is held to 60 photos an hour, and the next address is not affected", async () => {
  // a fresh module copy so the counter starts at zero
  const { createUploadLinkHandler: fresh } = await load("handler");
  const h = fresh({ site: "run", open: true });
  for (let i = 0; i < 6; i++) assert.equal((await post(h, good(10), { ip: "198.51.100.7" })).status, 200, `request ${i}`);
  const r = await post(h, good(1), { ip: "198.51.100.7" });
  assert.equal(r.status, 429);
  assert.match((await r.json()).message, /try again/i);
  assert.equal((await post(h, good(1), { ip: "198.51.100.8" })).status, 200);
});
await check("limiter forgets after its window and counts cost", async () => {
  let t = 0;
  const allow = createLimiter({ max: 5, windowMs: 1000, now: () => t });
  assert.ok(allow("a", 3)); assert.ok(allow("a", 2)); assert.ok(!allow("a", 1));
  t = 1001;
  assert.ok(allow("a", 5));
  assert.ok(!allow("a", 6));
});

for (const [s, n] of results) console.log(`${s} ${n}`);
fs.rmSync(out, { recursive: true, force: true });
process.exit(results.some(([s]) => s === "FAIL") ? 1 : 0);
