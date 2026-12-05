// End-to-end check of the editing screen's emailed-link sign-in (packages/ui/src/signin), against a built site and
// the photo page's stand-in for Resend. Build the site first, then from the repo root:
//   node packages/ui/tools/test-cms-signin.mjs [app]      (app defaults to boat)
// Starts the stand-in and the site twice (sign-in off, then on), prints PASS/FAIL per check, stops everything.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";

const app = process.argv[2] ?? "boat";
const SITE = "http://127.0.0.1:3491", MAIL = "http://127.0.0.1:3498";
const TOKEN = "github_pat_TEST_ONLY_not_a_real_token";
const procs = [];
const run = (args, env = {}, cwd) => { const p = spawn(args[0], args.slice(1), { cwd, env: { ...process.env, ...env }, stdio: "ignore" }); procs.push(p); return p; };
const wait = async (url) => { for (let i = 0; i < 120; i++) { try { await fetch(url); return; } catch { await new Promise((r) => setTimeout(r, 500)); } } throw new Error(`${url} did not start`); };
const get = (u, h = {}) => fetch(u, { redirect: "manual", headers: h });
const post = (u, body, h = {}) => fetch(u, { method: "POST", redirect: "manual", headers: { "Content-Type": "application/json", Origin: SITE, ...h }, body: JSON.stringify(body) });
const setCookies = (r) => r.headers.getSetCookie();
const cookieVal = (r, name) => setCookies(r).find((c) => c.startsWith(`${name}=`));
const pair = (c) => c.split(";")[0];
const results = [];
const check = async (name, fn) => { try { await fn(); results.push(["PASS", name]); } catch (e) { results.push(["FAIL", `${name}: ${e.message}`]); } };
const base = { KEYSTATIC_SECRET: "k".repeat(40), PORT: "3491" };
const start = async (env) => { const p = run(["npx", "next", "start", "-p", "3491", "-H", "127.0.0.1"], { ...base, ...env }, `apps/${app}`); await wait(SITE); return p; };
const stop = (p) => new Promise((r) => { p.on("exit", r); p.kill(); });

try {
  run(["node", "apps/review/tools/mock-resend.mjs"]);
  await wait(`${MAIL}/__sent`);
  const sent = async () => (await (await fetch(`${MAIL}/__sent`)).json());

  // Off: no CMS_GITHUB_TOKEN, so everything behaves as before this change.
  let site = await start({});
  await check("off: /edit goes straight to the editing screen", async () => {
    const r = await get(`${SITE}/edit`);
    assert.ok([302, 307, 308].includes(r.status), `status ${r.status}`);
    assert.match(r.headers.get("location"), /\/keystatic$/);
  });
  await check("off: GitHub sign-in unchanged", async () => {
    const r = await get(`${SITE}/api/keystatic/github/login`);
    assert.match(r.headers.get("location") ?? "", /^https:\/\/github\.com\/login\/oauth\/authorize/);
  });
  await check("off: email route is not there", async () => {
    assert.equal((await post(`${SITE}/api/cms/request`, { email: "greg@example.com" })).status, 404);
  });
  await stop(site);

  // On.
  site = await start({
    CMS_GITHUB_TOKEN: TOKEN, CMS_ALLOWED_EMAILS: "Kristen@Example.com, greg@example.com",
    CMS_RESEND_API_KEY: "mock-resend-key", CMS_MAIL_FROM: "edit@example.com", RESEND_API_URL: MAIL,
  });
  await check("on, signed out: /edit shows the email box", async () => {
    const r = await get(`${SITE}/edit`);
    assert.equal(r.status, 200);
    assert.match(await r.text(), /Email me a link/);
  });
  await check("on, signed out: Keystatic's sign-in sends people to /edit, not GitHub", async () => {
    const r = await get(`${SITE}/api/keystatic/github/login?from=`);
    assert.equal(r.status, 302);
    assert.equal(new URL(r.headers.get("location")).pathname, "/edit");
  });
  await check("on, signed out: no token on refresh", async () => {
    assert.equal((await post(`${SITE}/api/keystatic/github/refresh-token`, {})).status, 401);
  });
  await check("on: GitHub sign-in still there with ?github=1", async () => {
    const r = await get(`${SITE}/api/keystatic/github/login?github=1`);
    assert.match(r.headers.get("location") ?? "", /^https:\/\/github\.com\/login\/oauth\/authorize/);
  });
  await check("request from another site is refused", async () => {
    assert.equal((await post(`${SITE}/api/cms/request`, { email: "greg@example.com" }, { Origin: "https://evil.example" })).status, 403);
  });
  await check("address not on the list: same answer, no email", async () => {
    const r = await post(`${SITE}/api/cms/request`, { email: "stranger@example.com" });
    assert.deepEqual(await r.json(), { ok: true });
    assert.equal((await sent()).length, 0);
  });
  let link;
  await check("listed address (any capitals): one email, link to this site, no token in it", async () => {
    assert.equal((await post(`${SITE}/api/cms/request`, { email: " KRISTEN@example.com " })).status, 200);
    const m = await sent();
    assert.equal(m.length, 1);
    assert.deepEqual(m[0].to, ["kristen@example.com"]);
    assert.match(m[0].subject, /edit the .+ site/);
    link = m[0].text.match(/https?:\/\/\S+/)[0];
    assert.ok(link.startsWith(`${SITE}/api/cms/verify?t=`), link);
    assert.ok(!m[0].text.includes(TOKEN));
  });
  await check("second request within a minute: no second email", async () => {
    await post(`${SITE}/api/cms/request`, { email: "kristen@example.com" });
    assert.equal((await sent()).length, 1);
  });
  await check("tampered link: refused, no cookies", async () => {
    const r = await get(link.slice(0, -4) + "AAAA");
    assert.equal(r.status, 400);
    assert.equal(setCookies(r).length, 0);
  });
  let session;
  await check("link: signs in, opens the editing screen, hands it the token", async () => {
    const r = await get(link);
    assert.equal(r.status, 302);
    assert.equal(new URL(r.headers.get("location")).pathname, "/keystatic");
    const s = cookieVal(r, "cms_session"), t = cookieVal(r, "keystatic-gh-access-token");
    assert.ok(s && /HttpOnly/.test(s) && /Max-Age=2592000/.test(s), s);
    assert.ok(t && !/HttpOnly/.test(t) && decodeURIComponent(pair(t).split("=")[1]) === TOKEN, t);
    session = pair(s);
  });
  await check("signed in: refresh hands the token again", async () => {
    const r = await post(`${SITE}/api/keystatic/github/refresh-token`, {}, { Cookie: session });
    assert.equal(r.status, 200);
    assert.ok(decodeURIComponent(pair(cookieVal(r, "keystatic-gh-access-token")).split("=")[1]) === TOKEN);
  });
  await check("signed in: /edit goes to the editing screen", async () => {
    const e = await get(`${SITE}/edit`, { Cookie: session });
    assert.match(e.headers.get("location") ?? "", /\/keystatic$/);
  });
  await check("signed in but GitHub refused the token: a plain message, not a loop", async () => {
    const l = await get(`${SITE}/api/keystatic/github/login?from=`, { Cookie: session });
    assert.equal(l.status, 503);
    assert.match(await l.text(), /can't connect/);
  });
  await check("log out: clears all three cookies, back to /edit, revokes nothing", async () => {
    const r = await get(`${SITE}/api/keystatic/github/logout`, { Cookie: session });
    assert.equal(new URL(r.headers.get("location")).pathname, "/edit");
    for (const n of ["cms_session", "keystatic-gh-access-token", "keystatic-gh-refresh-token"]) assert.match(cookieVal(r, n) ?? "", /Max-Age=0/, n);
  });
  await check("robots.txt keeps crawlers off /edit and /api/cms", async () => {
    const t = await (await get(`${SITE}/robots.txt`)).text();
    assert.match(t, /Disallow: \/edit/);
    assert.match(t, /Disallow: \/api\/cms/);
  });
  await stop(site);

  // Taken off the list: the same session stops working at once.
  site = await start({ CMS_GITHUB_TOKEN: TOKEN, CMS_ALLOWED_EMAILS: "greg@example.com" });
  await check("removed from the list: session no longer counts", async () => {
    assert.equal((await post(`${SITE}/api/keystatic/github/refresh-token`, {}, { Cookie: session })).status, 401);
    assert.equal((await get(`${SITE}/edit`, { Cookie: session })).status, 200);
  });
} finally {
  for (const p of procs) p.kill();
  for (const [s, n] of results) console.log(`${s}  ${n}`);
  const failed = results.filter(([s]) => s === "FAIL").length;
  console.log(failed ? `${failed} failed` : `all ${results.length} passed`);
  process.exitCode = failed ? 1 : 0;
}
