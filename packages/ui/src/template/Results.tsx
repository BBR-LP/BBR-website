import { SiteHeader } from "./SiteHeader";
import { Footer } from "./sections";
import { getSite, sites } from "./registry";
import { tracked } from "./track";
import { typeface } from "./typeface";
import type { SiteContent, SiteSlug } from "./types";

export type ResultYear = { year: string; races: readonly { label: string; url: string | null }[] };

// The /results page: past race results by year, each a link to the timing company. `content` is the
// site's home page content, so the header menu, main button and footer are the same as there.
export function ResultsPage({ slug, content: c, words, years }: { slug: SiteSlug; content: SiteContent; words: { title: string; intro: string; older: string }; years: readonly ResultYear[] }) {
  const site = getSite(slug);
  const { color } = site.brand;
  const heading = typeface(site.brand, "heading");
  const nav = c.nav.map((n) => (n.href.startsWith("#") ? { ...n, href: `/${n.href}` } : n));
  return (
    <div id="top" className="flex-1 flex flex-col" style={{ ...typeface(site.brand, "body"), fontSize: "1.0625rem", background: color.neutral_surface, color: color.neutral_text }}>
      <SiteHeader site={site} nav={nav} cta={c.cta} ctaHref={c.ctaHref} others={sites.filter((s) => s.slug !== slug)} home="/" />
      <main className="mx-auto max-w-3xl w-full px-4 pb-24">
        <div className="py-16 text-center">
          <h1 className="text-4xl sm:text-5xl leading-tight" style={heading}>{words.title}</h1>
          <p className="mt-5 text-lg" style={{ color: color.neutral_text_muted }}>{words.intro}</p>
        </div>
        <div className="divide-y rounded-lg border" style={{ borderColor: color.neutral_border }}>
          {years.map((y) => (
            <section key={y.year} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-4" style={{ borderColor: color.neutral_border }}>
              <h2 className="text-2xl" style={heading}>{y.year}</h2>
              <ul className="flex flex-wrap gap-2">
                {y.races.map((r) => r.url && (
                  <li key={r.label}>
                    <a href={r.url} {...tracked("Results", { year: y.year, race: r.label })} target="_blank" rel="noopener"
                      aria-label={`${y.year} ${r.label} results`} className="inline-block rounded-full border px-4 py-2 text-sm hover:shadow-md transition-shadow" style={{ borderColor: color.neutral_border_strong }}>
                      {r.label}
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <p className="mt-8 text-center" style={{ color: color.neutral_text_muted }}>
          {words.older}{" "}
          <a href={`mailto:${c.contact.email}?subject=${encodeURIComponent("Past race results")}`} {...tracked("Email", { placement: "results" })} className="underline underline-offset-4">Email us</a>.
        </p>
      </main>
      <Footer site={site} contact={c.contact} social={c.social} dark={color.brand_dark} />
    </div>
  );
}
