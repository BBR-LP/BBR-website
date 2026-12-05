import type { Shot } from "./types";

// The places on a page a photo can fill, by the words Greg and Kristen see in the editing screen
// (bre/shared/photo-journal/001, Part 7). Order here is the order on the page. Boat and Bike use
// all of them. Every slot holds one photo except the gallery, which holds GALLERY_MIN to GALLERY_LIMIT.
export const photoSlots = [
  { value: "home-banner", label: "Home banner (chosen on the photo review page)" },
  { value: "story", label: "Story photo (wide, chosen on the photo review page)" },
  { value: "gallery", label: "Photo carousel (3 to 10, chosen on the photo review page)" },
  { value: "share", label: "Picture shown when the page's link is shared (wide)" },
] as const;

export type PhotoSlot = (typeof photoSlots)[number]["value"];
export const GALLERY_MIN = 3; // fewer than this doesn't make a carousel (turph, 2026-12-05)
export const GALLERY_LIMIT = 10;

// What a site's photo records look like once read (Keystatic reader, collection "photos").
// Which part of a photo stays in view when it is cropped to fit (the editing screen's "Keep in view").
export const FOCUS = ["top", "center", "bottom"] as const;

type PhotoEntry = { file: string | null; alt: string; slots: readonly string[]; focus?: (typeof FOCUS)[number] };
type PhotoRecord = { slug: string; entry: PhotoEntry };

// Every readable record, skipping any that isn't valid (say, a photo whose description is still empty).
// Keystatic's own `all()` throws on the first bad record, which would turn the whole page into an error
// for the sake of one photo; here the bad one is left out, noted in the server log, and the rest still show.
export async function readPhotoRecords(photos: { list(): Promise<string[]>; read(slug: string): Promise<PhotoEntry | null> }): Promise<PhotoRecord[]> {
  const records: PhotoRecord[] = [];
  for (const slug of await photos.list()) {
    try {
      const entry = await photos.read(slug);
      if (entry) records.push({ slug, entry });
    } catch (e) {
      console.warn(`Photo record "${slug}" skipped: ${e instanceof Error ? e.message.split("\n").slice(0, 2).join(" ") : e}`);
    }
  }
  return records;
}

// A record counts only when it has a picture and a description (the description is the alt text) and a slot
// is ticked for it. Publish writes records only for photos approved on the review page and takes them down when
// that changes, so every record is approved. Sorted by name, so the answer doesn't change between page loads.
function usable(records: readonly PhotoRecord[]) {
  return records.filter((r) => r.entry.file && r.entry.alt.trim()).sort((a, b) => a.slug.localeCompare(b.slug));
}

const shot = (r: PhotoRecord): Shot => ({ brief: r.entry.alt, alt: r.entry.alt, src: r.entry.file!, focus: r.entry.focus });

// For each single-photo slot, the photo to show, or nothing (the page then keeps its stand-in). When
// several records claim one slot, the first in the order above wins.
export function pickPhotos(records: readonly PhotoRecord[]): Partial<Record<Exclude<PhotoSlot, "gallery">, Shot>> {
  const ok = usable(records);
  const picks: Partial<Record<Exclude<PhotoSlot, "gallery">, Shot>> = {};
  for (const { value } of photoSlots) {
    if (value === "gallery") continue;
    const r = ok.find((x) => x.entry.slots.includes(value));
    if (r) picks[value] = shot(r);
  }
  return picks;
}

// The gallery (the photo carousel near the top): GALLERY_MIN to GALLERY_LIMIT photos ticked for it (chosen on the
// review page). Fewer than GALLERY_MIN ticked gives the site's own stand-ins, or an empty list (no carousel) without them.
export function pickGallery(records: readonly PhotoRecord[], standIns: readonly Shot[] = []): Shot[] {
  const ticked = usable(records).filter((r) => r.entry.slots.includes("gallery")).slice(0, GALLERY_LIMIT).map(shot);
  if (ticked.length >= GALLERY_MIN) return ticked;
  return standIns.length >= GALLERY_MIN ? standIns.slice(0, GALLERY_LIMIT) : [];
}
