// Click events (bre/shared/analytics-journal/001). Every name and placement is listed here, so a typo
// can't split one placement into two rows. Spread the result on a link; SiteAnalytics does the counting.
// Vercel takes two details per event on this plan. Links without it (Staff login) are never counted.
type Events = {
  "Main button": { placement: "header" | "menu" | "after-hero" | "prices"; label: string };
  Directions: { app: "apple" | "google" | "footer"; place: string };
  Call: { placement: "footer" };
  Email: { placement: "footer" | "results" };
  Results: { year: string; race: string };
  "Course map": { race: string };
  "Sister site": { to: string };
  Merchandise: Record<string, never>;
};

export type Tracked = { "data-track": string; "data-detail": string };

export function tracked<E extends keyof Events>(event: E, detail: Events[E]): Tracked {
  return { "data-track": event, "data-detail": JSON.stringify(detail) };
}
