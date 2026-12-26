import { notFound } from "next/navigation";
import { GuideNav } from "./GuideNav";
import { SiteHeader } from "./SiteHeader";
import { Footer, MainButton, MapButtons, MapEmbed, NoticeBar } from "./sections";
import { getRace } from "./runsignup";
import { getSite, sites } from "./registry";
import { typeface } from "./typeface";
import type { Brand, Guide, SiteContent, SiteSlug } from "./types";

// The race day guide (bre/shared/design-journal/007): everything about race weekend, one page per
// stage, with its own navigation. The home page scans; this is complete.

// The home page's section that sends people to the guide.
export function GuidePromo({ guide, color, heading }: { guide: Guide; color: Brand["color"]; heading: ReturnType<typeof typeface> }) {
  return (
    <section id="guide" className="mx-auto max-w-6xl w-full px-4 py-24 scroll-mt-20">
      <div className="relative overflow-hidden rounded-3xl px-6 pt-12 pb-32 sm:px-12 sm:py-20" style={{ background: color.primary_subtle }}>
        {/* A route running in from the edge to a spot on the map, cut off like the merchandise rings. */}
        <svg aria-hidden className="pointer-events-none absolute -left-12 bottom-5 h-auto w-72 sm:bottom-3 sm:w-80" viewBox="0 0 384 96" fill="none">
          <path d="M0 74 C 60 74, 80 30, 150 34 S 240 82, 340 48" stroke={color.brand_primary} strokeOpacity="0.4" strokeWidth="4" strokeLinecap="round" strokeDasharray="10 12" />
          <circle cx="356" cy="44" r="18" stroke={color.brand_secondary} strokeOpacity="0.35" strokeWidth="4" />
          <circle cx="356" cy="44" r="8" fill={color.brand_secondary} />
        </svg>
        <div className="relative grid gap-8 md:grid-cols-12 md:items-center">
          <div className="md:col-span-7">
            <p className="text-xs sm:text-sm uppercase tracking-widest font-medium" style={{ color: color.secondary_text }}>Race weekend</p>
            <h2 className="mt-3 text-6xl sm:text-7xl leading-[0.9]" style={heading}>{guide.title}</h2>
          </div>
          <div className="md:col-span-5 md:border-l-2 md:pl-8" style={{ borderColor: color.brand_secondary }}>
            <p className="text-lg leading-relaxed" style={{ color: color.neutral_text }}>{guide.line}</p>
            <a href={guide.path} className="mt-6 inline-flex items-center gap-2 rounded-full px-7 py-3.5 font-medium transition-opacity hover:opacity-90" style={{ background: color.primary_action, color: color.on_primary }}>
              Open the guide
              <span aria-hidden>→</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

export async function GuidePage({ slug, content: c, stage }: { slug: SiteSlug; content: SiteContent; stage: string }) {
  const guide = c.guide;
  const index = guide?.stages.findIndex((s) => s.slug === stage) ?? -1;
  if (!guide || index < 0) notFound();

  const site = getSite(slug);
  const { color } = site.brand;
  const heading = typeface(site.brand, "heading");
  const race = c.raceId ? await getRace(c.raceId) : null;
  const current = guide.stages[index];
  const next = guide.stages[index + 1];
  const href = (s: string) => (s ? `${guide.path}/${s}` : guide.path);
  const questions = c.goodToKnow.filter((q) => q.stage === current.slug);
  const muted = { color: color.neutral_text_muted };
  // The home page's "#section" menu links have to leave the guide first.
  const nav = c.nav.map((item) => (item.href.startsWith("#") ? { ...item, href: `/${item.href}` } : item));

  return (
    <div id="top" className="flex-1 flex flex-col" style={{ ...typeface(site.brand, "body"), fontSize: "1.0625rem", background: color.neutral_surface, color: color.neutral_text }}>
      {c.notice && <NoticeBar message={c.notice} color={color} />}
      <SiteHeader site={site} nav={nav} cta={c.cta} ctaHref={c.ctaHref} others={sites.filter((s) => s.slug !== slug)} home="/"
        below={<GuideNav items={guide.stages.map((s) => ({ href: href(s.slug), label: s.label, short: s.short, apart: s.apart }))} current={href(current.slug)} color={color} />} />

      <main className="mx-auto max-w-3xl w-full px-4 py-14">
        <p className="text-xs uppercase tracking-widest font-medium" style={{ color: color.secondary_text }}>{guide.title}{race && ` · ${race.date}`}</p>
        <h1 className="mt-3 text-4xl sm:text-5xl" style={heading}>{current.title}</h1>

        {current.showEvents && race && (
          <div className="mt-8 divide-y rounded-lg border" style={{ borderColor: color.neutral_border }}>
            {race.events.map((e) => (
              <div key={e.name} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 px-5 py-4" style={{ borderColor: color.neutral_border }}>
                <span className="text-lg" style={heading}>{e.name}</span>
                <span style={muted}>{e.date} · starts {e.start}{e.fee && ` · ${e.fee}`}</span>
              </div>
            ))}
          </div>
        )}
        {current.showEvents && <div className="mt-6"><MainButton href={c.ctaHref} label={race && !race.open ? "See the race" : c.cta} placement="guide" color={color} /></div>}

        {current.parts.map((p) => (
          <section key={p.title} className="mt-12">
            <h2 className="text-2xl" style={heading}>{p.title}</h2>
            {p.toConfirm && (
              <p className="mt-2 inline-block rounded px-2 py-1 text-sm" style={{ background: color.secondary_subtle, color: color.secondary_text }}>To be confirmed: {p.toConfirm}</p>
            )}
            {p.lines.map((line) => <p key={line} className="mt-3 leading-relaxed" style={muted}>{line}</p>)}
            {p.places?.map((place) => (
              <div key={place.label} className="mt-6">
                <div className="text-xs uppercase tracking-widest font-medium" style={{ color: color.secondary_text }}>{place.label}</div>
                <p className="mt-1 text-xl" style={heading}>{place.name}</p>
                <MapButtons place={place} color={color} />
              </div>
            ))}
            {p.places && <MapEmbed place={p.places[0]} className="mt-6 aspect-[4/3]" />}
          </section>
        ))}

        {questions.length > 0 && (
          <section className="mt-12">
            <h2 className="text-2xl" style={heading}>Questions</h2>
            <dl className="mt-4 divide-y" style={{ borderColor: color.neutral_border }}>
              {questions.map((q) => (
                <div key={q.q} className="py-4" style={{ borderColor: color.neutral_border }}>
                  <dt className="text-lg">{q.q}</dt>
                  <dd className="mt-2" style={muted}>{q.a}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        {next && (
          <a href={href(next.slug)} className="mt-16 flex items-center justify-between gap-4 rounded-lg border px-5 py-4 hover:opacity-70 transition-opacity" style={{ borderColor: color.neutral_border_strong }}>
            <span>
              <span className="block text-xs uppercase tracking-widest" style={muted}>Next</span>
              <span className="block text-xl" style={heading}>{next.label}</span>
            </span>
            <span aria-hidden className="text-2xl">→</span>
          </a>
        )}
      </main>

      <Footer site={site} contact={c.contact} social={c.social} dark={color.brand_dark} />
    </div>
  );
}
