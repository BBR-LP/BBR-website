// Race sponsors (bre/shared/sponsor-journal/001). Levels are in page order; a higher level gets a bigger logo.
export const SPONSOR_LEVELS = [
  { value: "presenting", label: "Presenting" },
  { value: "official", label: "Official" },
  { value: "partner", label: "Partner" },
  { value: "supporter", label: "Supporter" },
] as const;

export type SponsorLevel = (typeof SPONSOR_LEVELS)[number]["value"];
export type Sponsor = { name: string; level: SponsorLevel; logo?: string; website?: string; about?: string; perk?: string };

type SponsorEntry = { name: string; logo: string | null; level: SponsorLevel; website: string | null; about: string; perk: string; showing: boolean };

// Every readable sponsor that is switched on, highest level first, then by name. A record that isn't valid
// is left out and noted in the server log, so one bad entry can't take the page down (as for photos).
export async function readSponsors(sponsors: { list(): Promise<string[]>; read(slug: string): Promise<SponsorEntry | null> }): Promise<Sponsor[]> {
  const out: Sponsor[] = [];
  for (const slug of await sponsors.list()) {
    try {
      const e = await sponsors.read(slug);
      if (e?.showing) out.push({ name: e.name, level: e.level, logo: e.logo ?? undefined, website: e.website ?? undefined, about: e.about.trim() || undefined, perk: e.perk.trim() || undefined });
    } catch (err) {
      console.warn(`Sponsor record "${slug}" skipped: ${err instanceof Error ? err.message.split("\n").slice(0, 2).join(" ") : err}`);
    }
  }
  const rank = (s: Sponsor) => SPONSOR_LEVELS.findIndex((l) => l.value === s.level);
  return out.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
}
