// End-to-end check of email-link sign-in against stand-ins for GitHub and Resend. Run from apps/review:
//   node tools/test-signin.mjs <sorted.json> [tenant.json]      (tenant default: PHOTO_DATA_DIR/tenant.json, else ../../../photo-data/tenant.json)
// Starts the stand-ins and the page itself, exercises it over HTTP, prints PASS/FAIL per check, stops everything.
import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const batch = process.argv[2];
if (!batch) throw new Error("usage: node tools/test-signin.mjs <sorted.json>");
const tenantFile = process.argv[3] ?? path.join(process.env.PHOTO_DATA_DIR ?? "../../../photo-data", "tenant.json");
const firstSite = JSON.parse(fs.readFileSync(tenantFile, "utf8")).sites[0].id;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "signin-"));
const pem = path.join(tmp, "app.pem");
fs.writeFileSync(pem, crypto.generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey.export({ type: "pkcs8", format: "pem" }));
const PAGE = "http://127.0.0.1:3490", GH = "http://127.0.0.1:3499", MAIL = "http://127.0.0.1:3498";
const procs = [];
const run = (args, env = {}) => { const p = spawn(args[0], args.slice(1), { env: { ...process.env, ...env }, stdio: process.env.TEST_VERBOSE ? "inherit" : "ignore" }); procs.push(p); return p; };
const wait = async (url) => { for (let i = 0; i < 120; i++) { try { await fetch(url); return; } catch { await new Promise((r) => setTimeout(r, 500)); } } throw new Error(`${url} did not start`); };
const get = (u, h = {}) => fetch(u, { redirect: "manual", headers: h });
const post = (u, body, h = {}) => fetch(u, { method: "POST", redirect: "manual", headers: { "Content-Type": "application/json", Origin: PAGE, ...h }, body: JSON.stringify(body) });
const cookieOf = (r) => (r.headers.get("set-cookie") ?? "").split(";")[0];
const results = [];
const check = async (name, fn) => { try { await fn(); results.push(["PASS", name]); } catch (e) { results.push(["FAIL", `${name}: ${e.message}`]); } };

try {
  run(["node", "tools/mock-github.mjs", "--private-key", pem, "--batch", batch, "--tenant", tenantFile, "--conflict-once"]);
  run(["node", "tools/mock-resend.mjs"]);
  run(["npx", "next", "dev", "-p", "3490"], {
    REVIEW_MODE: "github", REVIEW_SESSION_SECRET: "x".repeat(40), REVIEW_BASE_URL: PAGE, REVIEW_DATA_REPO: "acme/photo-data",
    REVIEW_GITHUB_APP_ID: "12345", REVIEW_GITHUB_APP_PRIVATE_KEY: fs.readFileSync(pem, "utf8").replace(/\n/g, "\\n"),
    GITHUB_API_URL: GH, RESEND_API_URL: MAIL, REVIEW_RESEND_API_KEY: "mock-resend-key", REVIEW_MAIL_FROM: "photos@example.com",
    REVIEW_ALLOWED_EMAILS: "Ann@Example.com, bo@example.com",
  });
  await Promise.all([wait(`${GH}/__mints`), wait(`${MAIL}/__sent`), wait(PAGE)]);
  const sent = async () => (await (await fetch(`${MAIL}/__sent`)).json());
  const linkIn = (m) => m.text.match(/https?:\/\/\S+/)[0];

  await check("signed out: page asks for email, API refuses", async () => {
    assert.match(await (await get(PAGE)).text(), /Enter your email/);
    assert.equal((await post(`${PAGE}/api/decide`, { who: "K", sha: "x", action: "use" })).status, 401);
    assert.equal((await get(`${PAGE}/api/thumb/${"a".repeat(16)}`)).status, 401);
  });
  await check("request from another site is refused", async () => {
    assert.equal((await post(`${PAGE}/api/auth/request`, { email: "bo@example.com" }, { Origin: "https://evil.example" })).status, 403);
  });
  await check("address not on the list: same answer, no email", async () => {
    const r = await post(`${PAGE}/api/auth/request`, { email: "stranger@example.com" });
    assert.deepEqual(await r.json(), { ok: true });
    assert.equal((await sent()).length, 0);
  });
  let link;
  await check("listed address (any capitals): one email with a link", async () => {
    assert.equal((await post(`${PAGE}/api/auth/request`, { email: " ANN@example.com " })).status, 200);
    const m = await sent();
    assert.equal(m.length, 1);
    assert.deepEqual(m[0].to, ["ann@example.com"]);
    link = linkIn(m[0]);
    assert.ok(link.startsWith(`${PAGE}/api/auth/verify?t=`));
  });
  await check("second request within a minute sends nothing more", async () => {
    await post(`${PAGE}/api/auth/request`, { email: "ann@example.com" });
    assert.equal((await sent()).length, 1);
  });
  await check("tampered link is refused", async () => {
    assert.equal((await get(link.slice(0, -4) + "AAAA")).status, 400);
    assert.equal((await get(`${PAGE}/api/auth/verify`)).status, 400);
  });
  let cookie;
  await check("good link signs in and sets a long, HttpOnly cookie", async () => {
    const r = await get(link);
    assert.equal(r.status, 302);
    const sc = r.headers.get("set-cookie");
    assert.match(sc, /HttpOnly/); assert.match(sc, /Max-Age=2592000/);
    cookie = cookieOf(r);
  });
  await check("signed in: page shows photos and the email", async () => {
    const t = await (await get(PAGE, { Cookie: cookie })).text();
    assert.match(t, /ann@example\.com/);
    assert.doesNotMatch(t, /Enter your email/);
  });
  let sha;
  await check("a choice is saved as one commit by the app, with who and email", async () => {
    const photos = JSON.parse(fs.readFileSync(batch, "utf8")).photos;
    sha = photos[0].sha256;
    const r = await post(`${PAGE}/api/decide`, { who: "Ann", sha, action: "unsure" }, { Cookie: cookie });
    assert.equal(r.status, 200, await r.text());
    const commits = await (await fetch(`${GH}/__commits`)).json();
    assert.equal(commits.length, 1);
    const wk = commits[0].path;
    const text = (await (await fetch(`${GH}/__file?path=${wk}`)).json()).text;
    const d = JSON.parse(text.trim().split("\n").pop());
    assert.equal(d.by, "ann@example.com"); assert.equal(d.who, "Ann");
  });
  await check("a token minted once serves several saves (conflict retry included)", async () => {
    for (const a of ["use", "keep_off", "clear"]) assert.equal((await post(`${PAGE}/api/decide`, { who: "Ann", sha, action: a, site: firstSite }, { Cookie: cookie })).status, 200);
    assert.equal((await (await fetch(`${GH}/__mints`)).json()).mints, 1);
  });
  await check("12 simultaneous taps, 12 saved", async () => {
    const before = (await (await fetch(`${GH}/__commits`)).json()).length;
    const rs = await Promise.all(Array.from({ length: 12 }, () => post(`${PAGE}/api/decide`, { who: "Bo", sha, action: "unsure" }, { Cookie: cookie })));
    assert.ok(rs.every((r) => r.status === 200));
    assert.equal((await (await fetch(`${GH}/__commits`)).json()).length - before, 12);
  });
  await check("GitHub revokes the token: the page mints a new one and still saves", async () => {
    await fetch(`${GH}/__expire`);
    assert.equal((await post(`${PAGE}/api/decide`, { who: "Bo", sha, action: "unsure" }, { Cookie: cookie })).status, 200);
    assert.equal((await (await fetch(`${GH}/__mints`)).json()).mints, 2);
  });
  // ---- Phase 3 (audit 005): the log and the repo behave under real-world conditions the stand-in now reproduces
  const seed = (p, text) => fetch(`${GH}/__seed`, { method: "POST", body: JSON.stringify({ path: p, text }) });
  const fileText = async (p) => (await (await fetch(`${GH}/__file?path=${p}`)).json()).text;
  const logPath = async () => (await (await fetch(`${GH}/__commits`)).json()).at(-1).path; // the file the app is writing to now
  const gets = async () => (await fetch(`${GH}/__gets`)).json();
  const decide = (extra = {}) => post(`${PAGE}/api/decide`, { who: "Bo", sha, action: "unsure", ...extra }, { Cookie: cookie });
  await check("a log over 1 MB is appended to; nothing in it is lost", async () => {
    assert.equal((await decide()).status, 200);
    const p = await logPath();
    const line = JSON.stringify({ at: "2026-01-01T00:00:00.000Z", who: "Old", sha: "f".repeat(64), action: "unsure", site: null });
    const lines = Math.ceil(1_200_000 / (line.length + 1));
    await seed(p, (line + "\n").repeat(lines));
    assert.equal((await decide()).status, 200);
    const after = (await fileText(p)).trim().split("\n");
    assert.equal(after.length, lines + 1, "the old lines must all still be there");
    assert.equal(JSON.parse(after[0]).who, "Old");
  });
  await check("GitHub's rate limit: waits and retries once, and says so plainly when it keeps refusing", async () => {
    await fetch(`${GH}/__ratelimit?n=1`);
    assert.equal((await decide()).status, 200);
    await fetch(`${GH}/__ratelimit?n=9`);
    const r = await decide();
    await fetch(`${GH}/__ratelimit?n=0`);
    assert.equal(r.status, 502);
    assert.match((await r.json()).error, /slow down/i);
    assert.equal((await decide()).status, 200);
  });
  await check("a damaged line in the log is skipped, not fatal", async () => {
    await seed("decisions/0000-damaged.jsonl", 'not json at all\n{"at":5}\n{"at":"2026-01-02T00:00:00.000Z","who":"X","sha":"' + sha + '","action":"nonsense"}\n');
    const t = await (await get(PAGE, { Cookie: cookie })).text();
    assert.ok(!/could not be loaded/.test(t), "the page should still load with a damaged line in the log");
    assert.ok(/ann@example\.com/.test(t));
    assert.equal((await decide()).status, 200);
  });
  await check("the page can re-read the log (signed out: refused; signed in: the current choices)", async () => {
    assert.equal((await get(`${PAGE}/api/log`)).status, 401);
    const j = await (await get(`${PAGE}/api/log`, { Cookie: cookie })).json();
    assert.equal(typeof j.choices, "object");
    assert.equal(typeof j.places, "object");
  });
  await check("the batch is read once, not on every tap", async () => {
    const key = "batches/2026-10-22/sorted.json|raw";
    const before = (await gets())[key] ?? 0;
    for (let i = 0; i < 3; i++) assert.equal((await decide()).status, 200);
    assert.ok(((await gets())[key] ?? 0) - before <= 1, "the batch file should not be fetched on every save");
  });
  await check("a log file already read is not fetched again", async () => {
    await get(PAGE, { Cookie: cookie });
    const total = async () => Object.entries(await gets()).filter(([k]) => k.startsWith("decisions/") && k.endsWith("|raw")).reduce((n, [, v]) => n + v, 0);
    const before = await total();
    await get(PAGE, { Cookie: cookie });
    assert.equal((await total()) - before, 0);
  });
  await check("forged or other-purpose cookies do not sign in", async () => {
    assert.equal((await post(`${PAGE}/api/decide`, { who: "X", sha, action: "unsure" }, { Cookie: "review_session=abc.def.ghi" })).status, 401);
    const asSession = "review_session=" + link.split("t=")[1]; // a link used as a cookie
    assert.equal((await post(`${PAGE}/api/decide`, { who: "X", sha, action: "unsure" }, { Cookie: asSession })).status, 401);
  });
  await check("sign out clears the cookie; the old password-less path is gone", async () => {
    const r = await post(`${PAGE}/api/auth/logout`, {});
    assert.match(r.headers.get("set-cookie"), /Max-Age=0/);
    assert.equal((await get(`${PAGE}/api/auth/login`)).status, 404);
  });
} finally {
  procs.forEach((p) => p.kill());
  fs.rmSync(tmp, { recursive: true, force: true });
}
for (const [s, n] of results) console.log(s, n);
process.exit(results.some(([s]) => s === "FAIL") ? 1 : 0);
