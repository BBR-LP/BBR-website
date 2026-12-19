// Names and types shared by the page and the server. No file access in here: the browser imports this.

export const SITES = ["boat", "bike", "run", "mothers-day"] as const;
export type Site = (typeof SITES)[number];
export const SITE_NAMES: Record<Site, string> = {
  boat: "Mirror Lake Boat Rental",
  bike: "Bike Lake Placid",
  run: "Lake Placid Marathon",
  "mothers-day": "Mother's Day 10K",
};

export type Photo = {
  file: string;
  sha256: string;
  site: Site | null;
  taken: string | null;
  kind: "camera" | "copy" | "screenshot";
  people: (typeof PEOPLE)[number];
  hero: boolean;
  scene_text: string | null;
  width: number;
  height: number;
  near_duplicate_of: string | null;
  usable: { web: boolean; banner: boolean; copy: boolean };
  reasons: string[];
  conflict: boolean;
  dropbox_path?: string | null;
  dropbox_id?: string | null; // Dropbox's own id for the file: stays the same when someone moves or renames it
  dropbox_removed?: boolean; // deleted from Dropbox after the sort: nothing to show, so the page leaves it out
};

// The log's contract with photo-tools (review.py) is written down in BBR-photo-data/schema/contract.json; tools/test-contract.mjs
// checks these constants against it, so a word added on one side and not the other fails a test instead of a review session.
export const SCHEMA_VERSION = 1; // written on every new log line as `v`; a line without it is version 1
export const ACTIONS = ["use", "keep_off", "unsure", "clear"] as const;
export type Action = (typeof ACTIONS)[number];
export const PEOPLE = ["unknown", "none", "few", "crowd", "identifiable", "minors"] as const;
export type Decision = { v?: number; at: string; who: string; sha: string; action: Action; site?: Site | null; note?: string; children_ok?: boolean; by?: string };

// A place on a site's page photos are chosen for. Same words as the editing screen's "Where it's used"
// (packages/ui/src/template/photo-slots.ts); photo-tools publish ticks it on the photos' records, and the review
// page has the last word on these (publish puts them back if someone changes them in the editing screen).
// home-banner and story hold one wide photo each (`sha`); gallery is the photo carousel and holds CAROUSEL_MIN to CAROUSEL_LIMIT (`shas`); the site shows no
// carousel of its own until CAROUSEL_MIN are chosen (packages/ui photo-slots GALLERY_MIN/GALLERY_LIMIT, kept the same).
export const SLOTS = ["home-banner", "story", "gallery"] as const;
export type Slot = (typeof SLOTS)[number];
export const CAROUSEL_MIN = 3;
export const CAROUSEL_LIMIT = 10;
// "These photos go in this slot", one more line in the same log. The latest per site and slot wins:
// "boat/home-banner" -> the line that chose it. A carousel line carries the whole list, so an empty list clears it.
export type Placement = { v?: number; at: string; who: string; sha?: string; shas?: string[]; action: "place"; site: Site; slot: Slot; by?: string };
export type Places = Record<string, Placement>;
export const placeKey = (site: Site, slot: Slot) => `${site}/${slot}`;

type Candidate = Pick<Photo, "sha256" | "kind" | "width" | "height" | "hero" | "taken" | "near_duplicate_of">;
const chosenUseFor = (p: Candidate, choices: Record<string, Decision>, site: Site) =>
  !p.near_duplicate_of && p.kind === "camera" && choices[p.sha256]?.action === "use" && choices[p.sha256]?.site === site;

// Banner (and story photo) candidates for one business: photos chosen "Use" for it, camera originals, wider than tall.
// The ones the sort thought good for a big banner come first, then the newest.
export function bannerCandidates<P extends Candidate>(photos: P[], choices: Record<string, Decision>, site: Site): P[] {
  return photos
    .filter((p) => chosenUseFor(p, choices, site) && p.width > p.height)
    .sort((a, b) => Number(b.hero) - Number(a.hero) || (b.taken ?? "").localeCompare(a.taken ?? ""));
}

// Carousel candidates: every camera original chosen "Use" for the business, wide ones first (the carousel
// shows photos a little wider than tall), then the newest.
export function carouselCandidates<P extends Candidate>(photos: P[], choices: Record<string, Decision>, site: Site): P[] {
  return photos
    .filter((p) => chosenUseFor(p, choices, site))
    .sort((a, b) => Number(b.width > b.height) - Number(a.width > a.height) || (b.taken ?? "").localeCompare(a.taken ?? ""));
}

export type Section = { key: string; label: string; note?: string; items: Photo[] };

// The same grouping as the PDF contact sheet: one row per scene (near-duplicates hidden), originals by
// business, children first, then the unsure ones, then small copies.
export function sections(photos: Photo[]): Section[] {
  const keepers = photos.filter((p) => !p.near_duplicate_of && !p.dropbox_removed);
  const originals = keepers.filter((p) => p.kind === "camera" && p.usable.web);
  const byDate = (a: Photo, b: Photo) => (a.taken ?? "").localeCompare(b.taken ?? "");
  const out: Section[] = SITES.map((s) => ({
    key: s,
    label: SITE_NAMES[s],
    items: originals.filter((p) => p.site === s && p.people !== "minors").sort(byDate),
  }));
  out.push({
    key: "children",
    label: "Check first (children)",
    note: "These show children. Choosing Use means you are okay with the photo appearing on that business's website.",
    items: originals.filter((p) => p.site && p.people === "minors").sort(byDate),
  });
  out.push({
    key: "unsure",
    label: "Not sure",
    note: "We could not tell which business these belong to, or what they are. Pick a business if you know, or leave a short note.",
    items: keepers.filter((p) => !p.site).sort(byDate),
  });
  out.push({
    key: "copies",
    label: "Small copies",
    note: "These are copies saved from Facebook, WhatsApp or a screenshot, not the originals, so they are small. If the original is on a phone, upload it.",
    items: keepers.filter((p) => p.site && (p.kind === "copy" || p.kind === "screenshot")).sort(byDate),
  });
  return out.filter((s) => s.items.length > 0);
}
