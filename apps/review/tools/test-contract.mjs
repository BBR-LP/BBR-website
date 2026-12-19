// Checks the review page's words and log parsing against the contract in the data repo (BBR-photo-data/schema/contract.json),
// which photo-tools tests against too (bre/photo-tools/tests/test_contract.py). Run from apps/review:
//   PHOTO_DATA_DIR=<clone of BBR-photo-data> node tools/test-contract.mjs      (default: ../../../photo-data, as in the bre folder)
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const ts = createRequire(import.meta.url)("typescript");
const data = path.resolve(process.env.PHOTO_DATA_DIR ?? "../../../photo-data");
const c = JSON.parse(fs.readFileSync(path.join(data, "schema", "contract.json"), "utf8"));

// Compile the page's own lib files (types and fold have no other imports) and load them.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "contract-"));
for (const f of ["types", "fold", "mode"]) {
  const out = ts.transpileModule(fs.readFileSync(path.join("lib", `${f}.ts`), "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  fs.writeFileSync(path.join(tmp, `${f}.mjs`), out.replaceAll('"./types"', '"./types.mjs"'));
}
const T = await import(pathToFileURL(path.join(tmp, "types.mjs")));
const F = await import(pathToFileURL(path.join(tmp, "fold.mjs")));
const M = await import(pathToFileURL(path.join(tmp, "mode.mjs")));
const lines = (n) => fs.readFileSync(path.join(data, "schema", c.fixtures[n]), "utf8").split("\n").filter((l) => l.trim());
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
  assert.equal(M.cleanWho("Kristen\nfake: approved all"), "Kristen fake: approved all");
  assert.equal(M.cleanWho("a\u2028b\u0000c"), "a b c");
  assert.equal(M.cleanWho("x".repeat(100)).length, 40);
  assert.equal(M.cleanWho(42), "");
});
check("the words match", () => {
  assert.deepEqual([...T.SITES], c.sites);
  assert.deepEqual(T.SITE_NAMES, c.site_names);
  assert.deepEqual([...T.SLOTS], c.slots);
  assert.deepEqual([...T.ACTIONS], c.actions);
  assert.deepEqual([...T.PEOPLE], c.people);
  assert.equal(T.CAROUSEL_MIN, c.carousel.min);
  assert.equal(T.CAROUSEL_LIMIT, c.carousel.max);
  assert.equal(T.SCHEMA_VERSION, c.schema_version);
});
check("every valid line is understood", () => { for (const l of lines("valid")) assert.ok(F.parseLine(l), l); });
check("every invalid line is skipped", () => { for (const l of lines("invalid")) assert.equal(F.parseLine(l), null, l); });
check("the valid log folds to what the contract says", () => {
  const f = F.fold(lines("valid"));
  assert.equal(Object.keys(f.choices).length, c.fixtures.valid_folds_to.choices);
  assert.equal(Object.keys(f.places).length, c.fixtures.valid_folds_to.places);
  assert.equal(f.skipped, c.fixtures.valid_folds_to.skipped);
});
check("damaged lines are counted, not fatal", () => {
  const f = F.fold([...lines("invalid"), ...lines("valid")]);
  assert.equal(f.skipped, lines("invalid").length);
  assert.equal(Object.keys(f.choices).length, c.fixtures.valid_folds_to.choices);
});
fs.rmSync(tmp, { recursive: true, force: true });
for (const [s, n] of results) console.log(s, n);
process.exit(results.some(([s]) => s === "FAIL") ? 1 : 0);
