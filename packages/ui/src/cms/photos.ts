import { collection, fields } from "@keystatic/core";
import { FOCUS, photoSlots } from "../template/photo-slots";

const FOCUS_LABEL = { top: "Top", center: "Middle", bottom: "Bottom" } as const;

// One record per approved photo, per site (bre/decisions/013 A4, records per site). The web copy is made by
// photo-tools `publish` (2000 px, location data stripped), which also writes the record. Photos are chosen on
// the photo review page, not here (design journal 006 follow-up, 2026-12-05): which photos a site may use, the
// banner, the story photo, the carousel, and taking a photo down (Keep off). This screen shows where each photo is used and is
// where Kristen fixes the description. Saves land in the app's folder: content/photos/<name>/index.json and the
// picture beside it in public/photos/library/<name>/. Who is in a photo, the year and the original's name stay
// in the photo ledger (bre/photo-ledger), tied to the record by the last 8 characters of its folder name.
//
// The slot names are the words Greg and Kristen see ("Home banner"), never a file path; the list is
// template/photo-slots.ts, which the pages read the same way.

// Same words as photo-tools publish writes (USED_FOR there).
const USED_FOR = ["—", "Banner", "Story", "Carousel", "Banner and story", "Banner and carousel", "Story and carousel", "Banner, story and carousel"] as const;

// A site offers only the spots its page has (the 10K has no booking band): pass their values in `slots`.
export function photoCollection(opts: { slots?: readonly string[] } = {}) {
  return collection({
    label: "Photos",
    path: "content/photos/*/",
    slugField: "name",
    format: { data: "json" },
    entryLayout: "form",
    columns: ["usedFor"],
    schema: {
      name: fields.slug({
        name: { label: "Name", description: "Filled in for you.", validation: { length: { min: 1 } } },
      }),
      file: fields.image({
        label: "Photo",
        description: "Added for you from the photo review page; the original stays in Dropbox.",
        directory: "public/photos/library",
        publicPath: "/photos/library/",
        validation: { isRequired: true },
      }),
      alt: fields.text({
        label: "What the photo shows (for people who can't see it)",
        description: "One plain sentence. It is read aloud by screen readers and used by search engines. A first draft is filled in for you: fix it if it is wrong.",
        multiline: true,
        validation: { length: { min: 1 } },
      }),
      // Which part of the photo stays in view when the page crops it (the banner is a wide strip, so a
      // landscape photo loses its top and bottom; Kristen's marathon banner lost the start arch, 2026-12-05).
      focus: fields.select({
        label: "Keep in view",
        description: "When the page has to trim the photo to fit, which part to keep. Pick Top if something near the top (a sign, a banner) is being cut off.",
        options: FOCUS.map((v) => ({ label: FOCUS_LABEL[v], value: v })),
        defaultValue: "center",
      }),
      // Written by publish from the review page's choices, so the Photos list shows it as a column.
      usedFor: fields.select({
        label: "Banner, story or carousel",
        description: "Filled in from the photo review page each time photos are published.",
        options: USED_FOR.map((v) => ({ label: v, value: v })),
        defaultValue: USED_FOR[0],
      }),
      slots: fields.multiselect({
        label: "Where it's used",
        description: "The home banner, the story photo and the photo carousel are chosen on the photo review page, and a change to those three here is put back the next time photos are published. The shared-link picture is chosen here.",
        options: photoSlots.filter((s) => !opts.slots || opts.slots.includes(s.value)).map((s) => ({ ...s })),
      }),
    },
  });
}
