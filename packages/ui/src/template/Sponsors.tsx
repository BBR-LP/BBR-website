import { SiteHeader } from "./SiteHeader";
import { Footer } from "./sections";
import { getSite, sites } from "./registry";
import { SPONSOR_LEVELS, type Sponsor } from "./sponsor-records";
import { tracked } from "./track";
import { typeface } from "./typeface";
import type { Brand, SiteContent, SiteSlug } from "./types";

type Palette = Brand["color"];
type Heading = ReturnType<typeof typeface>;

// Tile size by level. Logos are fitted inside, never cropped, on white whatever the logo's own colours.
const TILE = {
  presenting: "h-36 w-72 p-5",
  official: "h-28 w-52 p-4",
  partner: "h-24 w-40 p-3",
  supporter: "h-20 w-36 p-3",
} as const;

function LogoTile({ sponsor: s, color }: { sponsor: Sponsor; color: Palette }) {
  const box = `flex max-w-full items-center justify-center rounded-lg border bg-white text-center ${TILE[s.level]}`;
  const inside = s.logo ? <img src={s.logo} alt={s.name} className="h-full w-full object-contain" /> : <span className="text-sm font-medium" style={{ color: color.neutral_text }}>{s.name}</span>;
  if (!s.website) return <div className={box} style={{ borderColor: color.neutral_border }}>{inside}</div>;
  // rel="sponsored": Google's mark for a paid link.
  return (
    <a href={s.website} {...tracked("Sponsor", { name: s.name })} target="_blank" rel="sponsored noopener" className={`${box} transition-shadow hover:shadow-md`} style={{ borderColor: color.neutral_border }}>
      {inside}
    </a>
  );
}

// The logos, level by level. `detail` adds each sponsor's words and runner offer (the sponsors page).
export function SponsorLevels({ sponsors, color, detail = false }: { sponsors: Sponsor[]; color: Palette; detail?: boolean }) {
  return (
    <div className="grid gap-10">
      {SPONSOR_LEVELS.map((level) => {
        const inLevel = sponsors.filter((s) => s.level === level.value);
        if (!inLevel.length) return null;
        return (
          <div key={level.value}>
            <h3 className="text-center text-xs uppercase tracking-widest font-medium" style={{ color: color.neutral_text_muted }}>{level.label}</h3>
            <ul className="mt-4 flex flex-wrap items-start justify-center gap-4">
              {inLevel.map((s) => (
                <li key={s.name} className="flex max-w-full flex-col items-center gap-2">
                  <LogoTile sponsor={s} color={color} />
                  {detail && s.about && <p className="max-w-72 text-center text-sm" style={{ color: color.neutral_text_muted }}>{s.about}</p>}
                  {detail && s.perk && <p className="max-w-72 text-center text-sm font-medium" style={{ color: color.secondary_text }}>{s.perk}</p>}
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

// The home page's sponsor section.
export function SponsorStrip({ sponsors, color, heading }: { sponsors: Sponsor[]; color: Palette; heading: Heading }) {
  return (
    <section id="sponsors" className="mx-auto max-w-6xl w-full px-4 pt-24 scroll-mt-20">
      <h2 className="text-center text-3xl" style={heading}>Our sponsors</h2>
      <div className="mt-10"><SponsorLevels sponsors={sponsors} color={color} /></div>
      <p className="mt-8 text-center"><a href="/sponsors" className="underline underline-offset-4">About our sponsors</a></p>
    </section>
  );
}

// The /sponsors page: thanks, the sponsors by level, and how to become one. `content` is the site's home
// page content, so the header menu, main button and footer are the same as there.
export function SponsorsPage({ slug, content: c, sponsors, words }: { slug: SiteSlug; content: SiteContent; sponsors: Sponsor[]; words: { title: string; intro: string; invite: string } }) {
  const site = getSite(slug);
  const { color } = site.brand;
  const heading = typeface(site.brand, "heading");
  const nav = c.nav.map((n) => (n.href.startsWith("#") ? { ...n, href: `/${n.href}` } : n));
  return (
    <div id="top" className="flex-1 flex flex-col" style={{ ...typeface(site.brand, "body"), fontSize: "1.0625rem", background: color.neutral_surface, color: color.neutral_text }}>
      <SiteHeader site={site} nav={nav} cta={c.cta} ctaHref={c.ctaHref} others={sites.filter((s) => s.slug !== slug)} home="/" />
      <main>
        <section className="mx-auto max-w-3xl px-4 py-16 text-center">
          <h1 className="text-4xl sm:text-5xl leading-tight" style={heading}>{words.title}</h1>
          <p className="mt-5 text-lg" style={{ color: color.neutral_text_muted }}>{words.intro}</p>
        </section>
        {sponsors.length > 0 && <section className="mx-auto max-w-6xl px-4 pb-24"><SponsorLevels sponsors={sponsors} color={color} detail /></section>}
        <section id="become" className="scroll-mt-20" style={{ background: color.neutral_bg }}>
          <div className="mx-auto max-w-3xl px-4 py-20 text-center">
            <h2 className="text-3xl" style={heading}>Become a sponsor</h2>
            <p className="mt-4 text-lg" style={{ color: color.neutral_text_muted }}>{words.invite}</p>
            <p className="mt-8">
              <a href={`mailto:${c.contact.email}?subject=${encodeURIComponent("Sponsoring the race")}`} {...tracked("Email", { placement: "sponsors" })}
                className="inline-block rounded-full px-6 py-3 text-sm font-medium hover:opacity-90 transition-opacity" style={{ background: color.primary_action, color: color.on_primary }}>
                Email us about sponsoring
              </a>
            </p>
          </div>
        </section>
      </main>
      <Footer site={site} contact={c.contact} social={c.social} dark={color.brand_dark} />
    </div>
  );
}
