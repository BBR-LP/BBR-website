import type { Guide, GuideStage, Place } from "@bbr/ui";

// The race day guide's fixed shape (bre/shared/design-journal/007): its pages and their names. The
// words are in content/guide-*.json, edited at /keystatic; questions come from content/faq.json.

export const PLACES: Place[] = [
  { label: "Start", name: "Main Street, Lake Placid", query: "Main Street, Lake Placid, NY" },
  { label: "Finish", name: "Olympic Speed Skating Oval", query: "Olympic Speed Skating Oval, Lake Placid, NY" },
];

export const GUIDE_PATH = "/race-day-guide";

// key: the editing-screen form that holds the page's words.
type Stage = { key: "guidePlan" | "guideDayBefore" | "guideRaceDay" | "guideAfter" | "guideSpectators"; slug: string; label: string; short?: string; title: string; apart?: boolean; showEvents?: boolean };

export const STAGES: Stage[] = [
  { key: "guidePlan", slug: "", label: "Plan ahead", title: "Plan ahead", showEvents: true },
  { key: "guideDayBefore", slug: "day-before", label: "Day before", title: "The day before" },
  { key: "guideRaceDay", slug: "race-day", label: "Race day", title: "Race day" },
  { key: "guideAfter", slug: "after-the-race", label: "After the race", title: "After the race" },
  { key: "guideSpectators", slug: "spectators", label: "Spectators and neighbors", short: "Spectators", title: "Spectators and neighbors", apart: true },
];

type Words = { parts: readonly { title: string; text: string; toConfirm: string; map: boolean }[] };

export const lines = (text: string) => text.split("\n").map((l) => l.trim()).filter(Boolean);

// Puts the words into the shape. A part without text is left out, and so is a page with no parts
// and no questions.
export function buildGuide(line: string, words: Record<Stage["key"], Words>, course: { text: string; toConfirm: string }, asked: string[]): Guide {
  const stages: GuideStage[] = STAGES.map(({ key, ...stage }) => {
    const parts = words[key].parts
      .filter((p) => lines(p.text).length > 0)
      .map((p) => ({ title: p.title, lines: lines(p.text), toConfirm: p.toConfirm.trim() || undefined, places: p.map ? PLACES : undefined }));
    // The course is its own box on the editing screen because the home page shows the same words.
    if (stage.slug === "race-day" && lines(course.text).length > 0) parts.push({ title: "The course", lines: lines(course.text), toConfirm: course.toConfirm.trim() || undefined, places: undefined });
    return { ...stage, parts };
  }).filter((s) => s.parts.length > 0 || s.showEvents || asked.includes(s.slug));
  return { path: GUIDE_PATH, title: "Race day guide", line, stages };
}
