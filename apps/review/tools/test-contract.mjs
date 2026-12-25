// Checks the review page's words and log parsing against Ozan's contract (maka/ozan/contract), which photo_tools tests
// against too. It names no customer: the site list it uses is the contract's own made-up one. Run from apps/review:
//   OZAN_CONTRACT=<maka/ozan/contract> node tools/test-contract.mjs      (default: ../../../../maka/ozan/contract)
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const ts = createRequire(import.meta.url)("typescript");
const contract = path.resolve(process.env.OZAN_CONTRACT ?? "../../../../maka/ozan/contract");
const c = JSON.parse(fs.readFileSync(path.join(contract, "contract.json"), "utf8"));

// Compile the page's own lib files (types and fold have no other imports) and load them.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "contract-"));
for (const f of ["types", "fold", "mode", "tenant"]) {
  const out = ts.transpileModule(fs.readFileSync(path.join("lib", `${f}.ts`), "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  fs.writeFileSync(path.join(tmp, `${f}.mjs`), out.replaceAll('"./types"', '"./types.mjs"'));
}
const T = await import(pathToFileURL(path.join(tmp, "types.mjs")));
const F = await import(pathToFileURL(path.join(tmp, "fold.mjs")));
const M = await import(pathToFileURL(path.join(tmp, "mode.mjs")));
const TN = await import(pathToFileURL(path.join(tmp, "tenant.mjs")));
// A made-up customer's settings, shaped as the page reads them from a data repo.
const tenantText = fs.readFileSync(path.join(contract, "fixtures", "tenant.json"), "utf8");
const tenant = TN.parseTenant(tenantText);
const ids = TN.siteIds(tenant);
const lines = (n) => fs.readFileSync(path.join(contract, c.fixtures[n]), "utf8").split("\n").filter((l) => l.trim());
const results = [];
const check = (name, fn) => { try { fn(); results.push(["PASS", name]); } catch (e) { results.push(["FAIL", `${name}: ${e.message}`]); } };

check("local mode (no sign-in) works on a laptop and is refused on Vercel", () => {
  assert.equal(M.localAllowed({ REVIEW_MODE: "local", REVIEW_DATA_DIR: "/x" }), true);
  assert.equal(M.localAllowed({ REVIEW_MODE: "local", REVIEW_DATA_DIR: "/x", VERCEL: "1" }), false);
  assert.equal(M.localAllowed({ REVIEW_MODE: "local", REVIEW_DATA_DIR: "/x", VERCEL_ENV: "production" }), false);
  assert.equal(M.localAllowed({ REVIEW_MODE: "local" }), false);
  assert.equal(M.localAllowed({ REVIEW_MODE: "github", REVIEW_DATA_DIR: "/x" }), false);
});
check("a typed name is one short plain line", () => {
  assert.equal(M.cleanWho("  Anne \n\t Marie  "), "Anne Marie");
  assert.equal(M.cleanWho("Ann\nfake: approved all"), "Ann fake: approved all");
  assert.equal(M.cleanWho("a\u2028b\u0000c"), "a b c");
  assert.equal(M.cleanWho("x".repeat(100)).length, 40);
  assert.equal(M.cleanWho(42), "");
});
check("the words match", () => {
  for (const s of c.fixture_sites) assert.ok(ids.includes(s), `the tenant must define the site ${s} the fixtures use`);
  assert.deepEqual([...T.SLOTS], c.slots);
  assert.deepEqual([...T.ACTIONS], c.actions);
  assert.deepEqual([...T.PEOPLE], c.people);
  assert.equal(T.CAROUSEL_MIN, c.carousel.min);
  assert.equal(T.CAROUSEL_LIMIT, c.carousel.max);
  assert.equal(T.SCHEMA_VERSION, c.schema_version);
});
check("the tenant file is understood, and bad ones are refused in words", () => {
  assert.ok(tenant.sites.length > 0 && tenant.sites.every((x) => x.name && x.dir));
  const ok = { version: 1, sites: [{ id: "shop", name: "Shop", dir: "shop" }] };
  assert.deepEqual(TN.siteIds(TN.parseTenant(JSON.stringify(ok))), ["shop"]);
  for (const bad of ["not json", "{}", JSON.stringify({ ...ok, version: 2 }), JSON.stringify({ ...ok, sites: [] }), JSON.stringify({ ...ok, sites: [{ id: "A b", name: "x", dir: "x" }] }), JSON.stringify({ ...ok, sites: [ok.sites[0], ok.sites[0]] })])
    assert.throws(() => TN.parseTenant(bad), /tenant\.json/);
});
check("a site the tenant does not list is skipped, one it lists is understood", () => {
  const place = JSON.stringify({ v: 1, at: "2026-12-19T10:00:00Z", who: "t", action: "place", site: "shop", slot: "home-banner", sha: "a".repeat(64) });
  assert.equal(F.parseLine(place, ["boat"]), null);
  assert.ok(F.parseLine(place, ["shop"]));
});
// The page is the product, not one customer's: names and places belong in tenant.json (maka/ozan/docs/007, step 2).
check("the code names no customer", () => {
  const words = /\b(bbr(?!\/)|greg|kristen|boat|bike|marathon)\b|lake ?placid|bikelake|mlboat|mirror lake|mother'?s day/i;
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
  const files = [...["app", "components", "lib", "tools"].flatMap(walk), ".env.example"].filter((f) => !f.endsWith("test-contract.mjs"));
  const found = files.flatMap((f) => fs.readFileSync(f, "utf8").split("\n").flatMap((l, i) => (words.test(l) ? [`${f}:${i + 1}`] : [])));
  assert.deepEqual(found, []);
});
check("every valid line is understood", () => { for (const l of lines("valid")) assert.ok(F.parseLine(l, ids), l); });
check("every invalid line is skipped", () => { for (const l of lines("invalid")) assert.equal(F.parseLine(l, ids), null, l); });
check("the valid log folds to what the contract says", () => {
  const f = F.fold(lines("valid"), ids);
  assert.equal(Object.keys(f.choices).length, c.fixtures.valid_folds_to.choices);
  assert.equal(Object.keys(f.places).length, c.fixtures.valid_folds_to.places);
  assert.equal(f.skipped, c.fixtures.valid_folds_to.skipped);
});
check("damaged lines are counted, not fatal", () => {
  const f = F.fold([...lines("invalid"), ...lines("valid")], ids);
  assert.equal(f.skipped, lines("invalid").length);
  assert.equal(Object.keys(f.choices).length, c.fixtures.valid_folds_to.choices);
});
fs.rmSync(tmp, { recursive: true, force: true });
for (const [s, n] of results) console.log(s, n);
process.exit(results.some(([s]) => s === "FAIL") ? 1 : 0);
