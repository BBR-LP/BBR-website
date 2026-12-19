import { localAllowed, type Mode } from "./mode";
import fs from "node:fs/promises";
import path from "node:path";
import { baseUrl, dataRepo, ghApp, githubConfigured } from "./github";
import { allowedEmails } from "./magic";
import { fold, type Folded } from "./fold";
import { parseTenant, siteIds, type Tenant } from "./tenant";
import { SCHEMA_VERSION, type Decision, type Photo, type Placement } from "./types";

// The review page's data. Two ways to run it, and nothing is served unless one is configured:
//   local   REVIEW_MODE=local + REVIEW_DATA_DIR: a folder from photo-tools (no sign-in; for trying it on one machine)
//   github  REVIEW_MODE=github + the GitHub App and email settings: sign in with an emailed link; batches and
//           decisions live in the private data repo (BBR-LP/BBR-photo-data), written by the GitHub App
// Photos themselves come from the business Dropbox later (Clients #96); until then the hosted page shows a
// stand-in image. Plan: bre/shared/photo-journal/001-workflow-plan.md (Part 5), decision 013 A10.

export type { Mode } from "./mode";
export function mode(): Mode | null {
  if (localAllowed(process.env)) return "local";
  if (process.env.REVIEW_MODE === "github" && githubConfigured() && baseUrl() && allowedEmails().length > 0) return "github";
  return null;
}
export const configured = () => mode() !== null;

export class NoBatch extends Error {}

export type Batch = { made: string; photos: Photo[] };
export type Store = {
  loadBatch(force?: boolean): Promise<Batch>;
  readTenant(): Promise<Tenant>;
  readDecisions(): Promise<Folded>;
  appendDecision(d: Decision | Placement, label: string): Promise<void>;
};

export { fold };
export type { Folded };
// ---------- local folder ----------
const dir = () => process.env.REVIEW_DATA_DIR as string;

export function localStore(): Store {
  return {
    async loadBatch() {
      return JSON.parse(await fs.readFile(path.join(dir(), "sorted.json"), "utf8"));
    },
    async readTenant() {
      return parseTenant(await fs.readFile(path.join(dir(), "tenant.json"), "utf8"));
    },
    async readDecisions() {
      const ids = siteIds(await this.readTenant());
      try {
        return fold((await fs.readFile(path.join(dir(), "decisions.jsonl"), "utf8")).split("\n"), ids);
      } catch {
        return { choices: {}, places: {}, skipped: 0 };
      }
    },
    async appendDecision(d) {
      await fs.appendFile(path.join(dir(), "decisions.jsonl"), JSON.stringify(d) + "\n");
    },
  };
}

export const thumbFile = (sha: string) => `${sha.slice(0, 16)}.jpg`;
export const readLocalThumb = (sha: string) => fs.readFile(path.join(dir(), "thumbs", thumbFile(sha)));

// ---------- the private data repo ----------
// One log file per day (decisions/2026-12-19.jsonl), so a busy review session cannot grow one file toward GitHub's 1 MB
// limit for reading it back through the JSON API (audit 005, H4). The older weekly files (2026-W49.jsonl) are read the same way.
const logPath = (iso: string) => `decisions/${iso.slice(0, 10)}.jsonl`;

// Saves to one file go through a queue in this server, one at a time, so people tapping together do not collide
// with each other; other servers (Vercel runs several) can still collide, hence the retry with a short random wait.
const queues = new Map<string, Promise<unknown>>();
function inTurn<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const run = (queues.get(key) ?? Promise.resolve()).then(fn, fn);
  queues.set(key, run.catch(() => undefined));
  return run;
}
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

// GitHub limits how fast content can be written, and says so with 429, or 403 plus Retry-After or "rate limit" in the
// message. Wait as told (up to 8 s) and try again twice; if it keeps refusing, say so in plain words instead of "403".
async function isRateLimited(r: Response) {
  if (r.status === 429) return true;
  if (r.status !== 403) return false;
  if (r.headers.get("retry-after") || r.headers.get("x-ratelimit-remaining") === "0") return true;
  return /rate limit|abuse/i.test(await r.clone().text().catch(() => ""));
}
async function limited(call: () => Promise<Response>): Promise<Response> {
  for (let i = 0; ; i++) {
    const r = await call();
    if (!(await isRateLimited(r))) return r;
    if (i >= 2) throw new Error("GitHub asked us to slow down. Please wait a minute and tap again.");
    await pause(Math.min(Number(r.headers.get("retry-after")) || 2, 8) * 1000 + Math.random() * 250);
  }
}

// Kept per server process (on globalThis, as in github.ts): the batch for a minute, and every log file by its blob sha,
// which never changes for the same content, so a file already read is not fetched again until it changes.
const mem = globalThis as unknown as { __reviewBlobs?: Map<string, string>; __reviewBatch?: { at: number; p: Promise<Batch> }; __reviewTenant?: { at: number; p: Promise<Tenant> } };
const blobs = () => (mem.__reviewBlobs ??= new Map<string, string>());
function remember(sha: string, text: string) {
  const m = blobs();
  m.set(sha, text);
  if (m.size > 60) m.delete(m.keys().next().value as string);
}
const BATCH_SECONDS = 60;

export function githubStore(): Store {
  const repo = dataRepo();

  async function list(p: string): Promise<{ name: string; type: string; sha?: string }[]> {
    const r = await limited(() => ghApp(`/repos/${repo}/contents/${p}`));
    if (r.status === 404) return [];
    if (!r.ok) throw new Error(`Could not list ${p} (${r.status})`);
    return r.json();
  }
  async function raw(p: string): Promise<string> {
    const r = await limited(() => ghApp(`/repos/${repo}/contents/${p}`, { accept: "application/vnd.github.raw+json" }));
    if (!r.ok) throw new Error(`Could not read ${p} (${r.status})`);
    return r.text();
  }

  return {
    async loadBatch(force = false) {
      const c = mem.__reviewBatch;
      if (!force && c && Date.now() - c.at < BATCH_SECONDS * 1000) return c.p;
      const p = (async () => {
        const dirs = (await list("batches")).filter((e) => e.type === "dir").map((e) => e.name).sort();
        if (dirs.length === 0) throw new NoBatch("No photos have been sent to review yet.");
        return JSON.parse(await raw(`batches/${dirs[dirs.length - 1]}/sorted.json`)) as Batch;
      })();
      mem.__reviewBatch = { at: Date.now(), p };
      p.catch(() => {
        if (mem.__reviewBatch?.p === p) mem.__reviewBatch = undefined;
      });
      return p;
    },
    // The customer's settings, from tenant.json at the top of the data repo; kept for a minute, like the batch.
    async readTenant() {
      const c = mem.__reviewTenant;
      if (c && Date.now() - c.at < BATCH_SECONDS * 1000) return c.p;
      const p = raw("tenant.json").then(parseTenant);
      mem.__reviewTenant = { at: Date.now(), p };
      p.catch(() => {
        if (mem.__reviewTenant?.p === p) mem.__reviewTenant = undefined;
      });
      return p;
    },
    async readDecisions() {
      const ids = siteIds(await this.readTenant());
      const files = (await list("decisions")).filter((e) => e.type === "file" && e.name.endsWith(".jsonl"));
      const texts = await Promise.all(
        files.map(async (f) => {
          const hit = f.sha ? blobs().get(f.sha) : undefined;
          if (hit !== undefined) return hit;
          const t = await raw(`decisions/${f.name}`);
          if (f.sha) remember(f.sha, t);
          return t;
        }),
      );
      const folded = fold(texts.flatMap((t) => t.split("\n")), ids);
      if (folded.skipped) console.warn(`review: skipped ${folded.skipped} damaged or unreadable log line(s)`);
      return folded;
    },
    // One commit per choice, made by the app; the message and the log line carry the name and email of who chose.
    // Two people saving at once is handled by re-reading and trying again. The log is read back in full or not at all:
    // if what GitHub returns is not the whole file, nothing is written, so a save can never replace a log with part of it.
    async appendDecision(d, label) {
      const p = logPath(d.at);
      return inTurn(p, async () => {
        for (let attempt = 0; attempt < 6; attempt++) {
          if (attempt > 0) await pause(80 + Math.random() * 220);
          const cur = await limited(() => ghApp(`/repos/${repo}/contents/${p}`));
          let text = "";
          let sha: string | undefined;
          if (cur.ok) {
            const j = await cur.json();
            sha = j.sha;
            const inline = j.encoding === "base64" && typeof j.content === "string" ? Buffer.from(j.content, "base64") : null;
            const buf = inline && inline.length === j.size ? inline : Buffer.from(await raw(p)); // over 1 MB the JSON answer has no content
            if (buf.length !== j.size) throw new Error("The log could not be read in full, so nothing was saved (to protect what is already in it). Please tell turph.");
            text = buf.toString("utf8");
          } else if (cur.status !== 404) {
            throw new Error(`Could not read the log (${cur.status})`);
          }
          const next = text + (text && !text.endsWith("\n") ? "\n" : "") + JSON.stringify({ v: SCHEMA_VERSION, ...d }) + "\n";
          const body = { message: `choice: ${label}`, content: Buffer.from(next).toString("base64"), sha };
          const put = await limited(() => ghApp(`/repos/${repo}/contents/${p}`, { method: "PUT", body: JSON.stringify(body), headers: { "Content-Type": "application/json" } }));
          if (put.ok) {
            const saved = (await put.json().catch(() => null))?.content?.sha;
            if (saved) remember(saved, next);
            return;
          }
          if (put.status !== 409 && put.status !== 422) throw new Error(`Could not save (${put.status})`);
        }
        throw new Error("Someone else was saving at the same moment. Please tap again.");
      });
    },
  };
}
