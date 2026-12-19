import { ACTIONS, SCHEMA_VERSION, SLOTS, placeKey, type Decision, type Placement, type Places } from "./types";

// Every selection is one line in an append-only log: who, when, what. Nothing is ever rewritten.
// The latest line per photo wins; a "clear" removes the choice. A "place" line (this photo is the banner)
// is kept apart: the latest per site and slot wins, and it leaves the photo's Use choice as it was.
// One damaged line must not take the whole page down (audit 005): a line that is not JSON, is not a choice this
// version understands, or is from a newer version is skipped and counted, and the rest is used.
export type Folded = { choices: Record<string, Decision>; places: Places; skipped: number };

export function parseLine(line: string, siteIds: readonly string[]): Decision | Placement | null {
  let d: unknown;
  try {
    d = JSON.parse(line);
  } catch {
    return null;
  }
  if (!d || typeof d !== "object") return null;
  const x = d as Record<string, unknown>;
  if (typeof x.at !== "string" || Number.isNaN(Date.parse(x.at))) return null;
  if (x.v !== undefined && (typeof x.v !== "number" || x.v > SCHEMA_VERSION)) return null;
  if (x.action === "place") {
    if (!(siteIds as readonly unknown[]).includes(x.site) || !(SLOTS as readonly unknown[]).includes(x.slot)) return null;
    return d as Placement;
  }
  if (!(ACTIONS as readonly unknown[]).includes(x.action) || typeof x.sha !== "string") return null;
  return d as Decision;
}

export function fold(lines: string[], siteIds: readonly string[]): Folded {
  const all: (Decision | Placement)[] = [];
  let skipped = 0;
  for (const l of lines) {
    if (!l.trim()) continue;
    const d = parseLine(l.trim(), siteIds);
    if (d) all.push(d);
    else skipped++;
  }
  all.sort((a, b) => a.at.localeCompare(b.at));
  const choices: Record<string, Decision> = {};
  const places: Places = {};
  for (const d of all) {
    if (d.action === "place") places[placeKey(d.site, d.slot)] = d;
    else if (d.action === "clear") delete choices[d.sha];
    else choices[d.sha] = d;
  }
  return { choices, places, skipped };
}
