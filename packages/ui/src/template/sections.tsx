import { Carousel } from "./Carousel";
import { CurrentYear } from "./CurrentYear";
import { SiteLogo } from "./SiteLogo";
import { tracked, type Tracked } from "./track";
import { typeface } from "./typeface";
import type { SiteInfo } from "./registry";
import type { Race } from "./runsignup";
import type { Brand, Location, Place, RateTable, Shot, SiteContent } from "./types";

// A photo, or until one exists, a colored block with the brief saying what the photo should show.
export function Photo({ shot, from, to, className = "" }: { shot: Shot; from: string; to: string; className?: string }) {
  if (shot.src) return <img src={shot.src} alt={shot.alt ?? shot.brief} className={`w-full object-cover ${className}`} style={{ objectPosition: `center ${shot.focus ?? "center"}` }} />;
  return (
    <div className={`flex items-center justify-center p-6 ${className}`}
      style={{ background: `linear-gradient(135deg, ${from}, ${to})` }}>
      <span className="max-w-xs text-center text-xs uppercase tracking-widest text-white/70">Photo to come · {shot.brief}</span>
    </div>
  );
}

type Palette = Brand["color"];
type Heading = ReturnType<typeof typeface>;

// The photo carousel: a row of the site's photos that turns on its own, right after the booking (or race) section.
export function Gallery({ gallery, color, heading }: { gallery: { title: string; photos: Shot[] }; color: Palette; heading: Heading }) {
  return (
    <section id="gallery" className="mx-auto max-w-6xl w-full px-4 pb-24 scroll-mt-20">
      <h2 className="text-3xl text-center" style={heading}>{gallery.title}</h2>
      <div className="mt-10">
        <Carousel label={gallery.title} buttonBg={color.primary_action} buttonText={color.on_primary}>
          {gallery.photos.map((p) => (
            <li key={p.src} className="snap-start shrink-0 basis-[85%] sm:basis-[46%] lg:basis-[32%]">
              <Photo shot={p} from={color.brand_primary} to={color.brand_dark} className="aspect-[4/3] rounded-lg" />
            </li>
          ))}
        </Carousel>
      </div>
    </section>
  );
}

export function MainButton({ href, label, placement, color }: { href: string; label: string; placement: "after-hero" | "prices"; color: Palette }) {
  return (
    <a href={href} {...tracked("Main button", { placement, label })} target="_blank" rel="noopener" className="inline-block rounded-full px-6 py-3 text-sm font-medium hover:opacity-90 transition-opacity"
      style={{ background: color.primary_action, color: color.on_primary }}>{label}</a>
  );
}

// Race date, events, start times and today's entry price, read live from RunSignUp.
export function RaceDay({ race, href, cta, color, heading }: { race: Race | null; href: string; cta: string; color: Palette; heading: Heading }) {
  return (
    <section id="race" className="mx-auto max-w-4xl w-full px-4 pb-24 scroll-mt-20">
      <h2 className="text-center text-sm uppercase tracking-widest" style={{ color: color.neutral_text_muted }}>Race day</h2>
      {race ? (
        <>
          <p className="mt-4 text-center text-3xl sm:text-4xl" style={heading}>{race.date}</p>
          <div className="mt-10 divide-y rounded-lg border" style={{ borderColor: color.neutral_border }}>
            {race.events.map((e) => (
              <div key={e.name} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 px-5 py-4" style={{ borderColor: color.neutral_border }}>
                <span className="text-lg" style={heading}>{e.name}</span>
                <span style={{ color: color.neutral_text_muted }}>{e.date} · starts {e.start}{e.fee && ` · ${e.fee}`}</span>
              </div>
            ))}
          </div>
          <p className="mt-4 text-center text-sm" style={{ color: color.neutral_text_muted }}>
            Prices go up closer to race day. A small processing fee is added when you sign up.
          </p>
        </>
      ) : (
        <p className="mt-4 text-center text-lg" style={{ color: color.neutral_text_muted }}>See the date, events and prices on the sign-up page.</p>
      )}
      <div className="mt-8 text-center"><MainButton href={href} label={race && !race.open ? "See the race" : cta} placement="after-hero" color={color} /></div>
    </section>
  );
}

export function Rates({ rates, hours, href, cta, color, heading }: { rates: RateTable; hours?: { title: string; lines: string[] }; href: string; cta: string; color: Palette; heading: Heading }) {
  return (
    <section id="rates" className="mx-auto max-w-4xl w-full px-4 py-24 scroll-mt-20">
      <h2 className="text-center text-3xl" style={heading}>{rates.title}</h2>
      <div className="mt-10 overflow-x-auto rounded-lg border" style={{ borderColor: color.neutral_border }}>
        <table className="w-full text-left">
          {rates.columns.length > 1 && (
            <thead>
              <tr className="text-[11px] sm:text-xs uppercase tracking-wider sm:tracking-widest" style={{ color: color.neutral_text_muted }}>
                <th className="px-3 sm:px-5 py-3 font-medium"></th>
                {rates.columns.map((col) => <th key={col} className="px-2 sm:px-5 py-3 font-medium text-right whitespace-nowrap">{col}</th>)}
              </tr>
            </thead>
          )}
          <tbody>
            {rates.rows.map((r) => (
              <tr key={r.name} className="border-t" style={{ borderColor: color.neutral_border }}>
                <td className="px-3 sm:px-5 py-4">{r.name}</td>
                {r.prices.map((p, i) => <td key={i} className="px-2 sm:px-5 py-4 text-right tabular-nums whitespace-nowrap">{p}{rates.columns.length === 1 && <span style={{ color: color.neutral_text_muted }}> / hour</span>}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="mt-4 space-y-1 text-sm" style={{ color: color.neutral_text_muted }}>
        {rates.notes.map((n) => <li key={n}>{n}</li>)}
      </ul>
      {hours && (
        <div className="mt-10 rounded-lg px-5 py-5" style={{ background: color.neutral_bg }}>
          <div className="text-xs uppercase tracking-widest font-medium" style={{ color: color.secondary_text }}>{hours.title}</div>
          {hours.lines.map((l) => <p key={l} className="mt-1">{l}</p>)}
        </div>
      )}
      <div className="mt-8 text-center"><MainButton href={href} label={cta} placement="prices" color={color} /></div>
    </section>
  );
}

// The main button again, right after the hero, for anyone who missed it in the header.
export function BookBand({ book, href, cta, color, dark, onDark, heading }: { book: { title: string; line: string }; href: string; cta: string; color: Palette; dark: string; onDark: string; heading: Heading }) {
  return (
    <section className="mx-auto max-w-6xl w-full px-4 pb-24">
      <div className="rounded-2xl px-6 py-10 sm:px-12 flex flex-col md:flex-row md:items-center justify-between gap-6" style={{ background: dark, color: onDark }}>
        <div>
          <h2 className="text-3xl" style={heading}>{book.title}</h2>
          <p className="mt-2 text-lg opacity-85">{book.line}</p>
        </div>
        <a href={href} {...tracked("Main button", { placement: "after-hero", label: cta })} target="_blank" rel="noopener" className="self-start md:self-auto shrink-0 rounded-full bg-white px-7 py-3.5 font-medium hover:opacity-90 transition-opacity"
          style={{ color: color.primary_action }}>{cta}</a>
      </div>
    </section>
  );
}

// Merchandise: the race's store on RunSignUp, linked, never sold on the page (design journal 001, principle 9).
// A panel in the brand's secondary colour (lilac for the 10K, red for the marathon), apart from the dark booking band: the headline large
// on the left, the line and the button on the right, a ring in the empty corner below the headline as the only
// decoration (never behind words). On a phone the
// two halves sit one above the other.
export function Merch({ merch, color, heading }: { merch: NonNullable<SiteContent["merch"]>; color: Palette; heading: Heading }) {
  // The panel and its rings in the brand's secondary color, or its primary (navy rings are fainter: a dark color at the same strength is heavier).
  const primary = merch.tone === "primary";
  const ring = primary ? { stroke: color.brand_primary, outer: 0.25, inner: 0.4 } : { stroke: color.brand_secondary, outer: 0.45, inner: 0.6 };
  return (
    <section id="merch" className="mx-auto max-w-6xl w-full px-4 py-24 scroll-mt-20">
      <div className="relative overflow-hidden rounded-3xl px-6 pt-12 pb-32 sm:px-12 sm:py-20" style={{ background: primary ? color.primary_subtle : color.secondary_subtle }}>
        <svg aria-hidden className="pointer-events-none absolute -bottom-48 -left-28 h-72 w-72 sm:-bottom-64 sm:-left-24 sm:h-96 sm:w-96" viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="38" fill="none" stroke={ring.stroke} strokeWidth="10" opacity={ring.outer} />
          <circle cx="50" cy="50" r="22" fill="none" stroke={ring.stroke} strokeWidth="2" opacity={ring.inner} />
        </svg>
        <div className="relative grid gap-8 md:grid-cols-12 md:items-center">
          <div className="md:col-span-7">
            <p className="text-xs sm:text-sm uppercase tracking-widest font-medium" style={{ color: color.secondary_text }}>Merchandise</p>
            <h2 className="mt-3 text-6xl sm:text-7xl leading-[0.9]" style={heading}>{merch.title}</h2>
          </div>
          <div className="md:col-span-5 md:border-l-2 md:pl-8" style={{ borderColor: color.brand_secondary }}>
            <p className="text-lg leading-relaxed" style={{ color: color.neutral_text }}>{merch.line}</p>
            <a href={merch.href} {...tracked("Merchandise", {})} target="_blank" rel="noopener" className="mt-6 inline-flex items-center gap-2 rounded-full px-7 py-3.5 font-medium transition-opacity hover:opacity-90"
              style={{ background: color.primary_action, color: color.on_primary }}>
              {merch.cta}
              <span aria-hidden>↗</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

// "Open in Maps" for both phones: Apple Maps opens the Maps app on an iPhone, Google Maps on Android.
export function MapButtons({ place, color }: { place: Place; color: Palette }) {
  const q = encodeURIComponent(place.query);
  const links = [
    { app: "apple" as const, label: "Apple Maps", href: `https://maps.apple.com/?q=${q}` },
    { app: "google" as const, label: "Google Maps", href: `https://www.google.com/maps/search/?api=1&query=${q}` },
  ];
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {links.map((l) => (
        <a key={l.label} href={l.href} {...tracked("Directions", { app: l.app, place: place.label })} target="_blank" rel="noopener" className="rounded-full border px-4 py-2 text-sm hover:opacity-80 transition-opacity"
          style={{ borderColor: color.neutral_border_strong }}>Open in {l.label}</a>
      ))}
    </div>
  );
}

export function MapEmbed({ place, className = "" }: { place: Place; className?: string }) {
  return (
    <iframe title={`Map: ${place.name}`} loading="lazy" referrerPolicy="no-referrer-when-downgrade"
      src={`https://www.google.com/maps?q=${encodeURIComponent(place.query)}&output=embed`}
      className={`w-full rounded-lg border-0 ${className}`} />
  );
}

// Rentals: find the shop or dock. Races: the course, starting with where it starts.
export function LocationSection({ location, color, heading }: { location: Location; color: Palette; heading: Heading }) {
  const label = (text: string) => <div className="text-xs uppercase tracking-widest font-medium" style={{ color: color.secondary_text }}>{text}</div>;
  return (
    <section id="location" className="mx-auto max-w-6xl w-full px-4 py-24 scroll-mt-20">
      <h2 className="text-center text-3xl" style={heading}>{location.title}</h2>
      {location.kind === "facility" ? (
        <div className="mt-10 grid gap-8 md:grid-cols-2 md:items-center">
          <MapEmbed place={location.place} className="aspect-[4/3]" />
          <div>
            {label(location.place.label)}
            <p className="mt-1 text-xl" style={heading}>{location.place.name}</p>
            {location.directions.map((d) => <p key={d} className="mt-3" style={{ color: color.neutral_text_muted }}>{d}</p>)}
            <MapButtons place={location.place} color={color} />
          </div>
        </div>
      ) : (
        <>
          <p className="mx-auto mt-6 max-w-3xl text-center text-lg leading-relaxed" style={{ color: color.neutral_text_muted }}>{location.intro}</p>
          <div className="mt-12 grid gap-8 md:grid-cols-2 md:items-start">
            {location.myMap ? (
              <iframe title="Map of the race courses" loading="lazy" src={`https://www.google.com/maps/d/embed?mid=${location.myMap.id}&ll=${location.myMap.center}&z=${location.myMap.zoom}`}
                className="w-full rounded-lg border-0 aspect-[3/4] sm:aspect-[4/3]" />
            ) : (
              <MapEmbed place={location.places[0]} className="aspect-[4/3]" />
            )}
            <div>
              {location.places.map((p) => (
                <div key={p.label} className="mb-6">
                  {label(p.label)}
                  <p className="mt-1 text-xl" style={heading}>{p.name}</p>
                  <MapButtons place={p} color={color} />
                </div>
              ))}
              <ul className="space-y-2" style={{ color: color.neutral_text_muted }}>
                {location.details.map((d) => <li key={d}>{d}</li>)}
              </ul>
              {location.pdf && (
                <div className="mt-6">
                  <a href={location.pdf.href} target="_blank" rel="noopener" className="inline-block rounded-full border px-4 py-2 text-sm hover:opacity-80 transition-opacity"
                    style={{ borderColor: color.neutral_border_strong }}>Course maps (PDF)</a>
                  {location.pdf.note && <p className="mt-2 text-sm" style={{ color: color.neutral_text_muted }}>{location.pdf.note}</p>}
                </div>
              )}
            </div>
          </div>
          <div className={`mt-12 grid gap-6 ${location.maps.length > 1 ? "sm:grid-cols-3" : "max-w-sm mx-auto"}`}>
            {location.maps.map((m) => (
              <a key={m.src} href={m.src} {...tracked("Course map", { race: m.label })} target="_blank" rel="noopener" className="group block">
                <img src={m.src} alt={`${m.label} course map`} className="w-full rounded-lg border" style={{ borderColor: color.neutral_border }} />
                <span className="mt-2 block text-center text-sm group-hover:underline" style={{ color: color.neutral_text_muted }}>{m.label} course map (tap to enlarge)</span>
              </a>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

// Questions per site: Kristen's own (five per site, arriving) plus stand-ins built from facts on the live sites.
export function GoodToKnow({ items, color, heading }: { items: { q: string; a: string }[]; color: Palette; heading: Heading }) {
  return (
    <section id="good-to-know" className="scroll-mt-20" style={{ background: color.neutral_bg }}>
      <div className="mx-auto max-w-3xl px-4 py-24">
        <h2 className="text-center text-3xl" style={heading}>Good to know</h2>
        <div className="mt-10 divide-y" style={{ borderColor: color.neutral_border }}>
          {items.map((i) => (
            <details key={i.q} className="group py-5" style={{ borderColor: color.neutral_border }}>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg">
                {i.q}<span aria-hidden className="text-2xl transition-transform group-open:rotate-45" style={{ color: color.neutral_text_muted }}>+</span>
              </summary>
              <p className="mt-3" style={{ color: color.neutral_text_muted }}>{i.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

// `color` is the page's own palette: the card sits on this site's page, showing another site's logo.
export function SisterSite({ site, color }: { site: SiteInfo; color: Palette }) {
  return (
    <a href={site.url} {...tracked("Sister site", { to: site.slug })}
      className="flex flex-col items-center gap-4 rounded-lg border p-8 transition-colors hover:border-[var(--hover)]"
      style={{ borderColor: color.neutral_border, ["--hover" as string]: color.neutral_border_strong }}>
      <div className="h-16 flex items-center rounded px-2" style={site.logoOnDark ? { background: site.brand.color.brand_primary } : undefined}>
        <SiteLogo site={site} className="max-h-14 object-contain" />
      </div>
      {site.logo && <span className="text-sm font-medium">{site.name}</span>}
      {/* The other site's own search description, reused whole (turph, 2026-10-14): no separate card copy. */}
      <p className="text-center text-sm leading-relaxed" style={{ color: color.neutral_text_muted }}>{site.description}</p>
    </a>
  );
}

// Contact on a solid background, each item a big tap target that does the thing:
// call, open the map, or start an email.
// Facebook and Instagram, drawn as plain outline marks in the footer's own colour (not the companies' full-colour logos).
const SOCIAL = [
  {
    key: "facebook" as const,
    name: "Facebook",
    icon: <path d="M14 8.5h2.5V5H14c-2.5 0-4 1.6-4 4.1V11H7.5v3.5H10V21h3.5v-6.5H16l.5-3.5h-3V9.4c0-.6.3-.9.9-.9Z" fill="currentColor" />,
  },
  {
    key: "instagram" as const,
    name: "Instagram",
    icon: (
      <g fill="none" stroke="currentColor" strokeWidth="1.8">
        <rect x="4" y="4" width="16" height="16" rx="4.5" />
        <circle cx="12" cy="12" r="3.8" />
        <circle cx="17" cy="7" r="0.6" fill="currentColor" stroke="none" />
      </g>
    ),
  },
];

export function Footer({ site, contact, social, address, dark }: { site: SiteInfo; contact: SiteContent["contact"]; social?: SiteContent["social"]; address?: string; dark: string }) {
  const accounts = SOCIAL.filter((s) => social?.[s.key]);
  const actions = [
    contact.phone && { label: "Call", value: contact.phone, href: `tel:+1${contact.phone.replace(/\D/g, "")}`, track: tracked("Call", { placement: "footer" }) },
    address && { label: "Directions", value: address, href: `https://maps.google.com/?q=${encodeURIComponent(address)}`, track: tracked("Directions", { app: "footer", place: "Address" }) },
    { label: "Email", value: contact.email, href: `mailto:${contact.email}`, track: tracked("Email", { placement: "footer" }) },
  ].filter((a): a is { label: string; value: string; href: string; track: Tracked } => Boolean(a));

  return (
    <footer id="visit" className="mt-auto scroll-mt-20" style={{ background: dark, color: site.brand.color.brand_on_dark }}>
      <div className="mx-auto max-w-6xl px-4 py-14">
        <div className="grid gap-3 sm:grid-cols-3">
          {actions.map((a) => (
            <a key={a.label} href={a.href} {...a.track}
              className="flex min-h-16 flex-col justify-center rounded-lg bg-white/10 px-5 py-4 hover:bg-white/15 transition-colors">
              <span className="text-xs uppercase tracking-widest opacity-70">{a.label}</span>
              <span className="mt-1 break-words">{a.value}</span>
            </a>
          ))}
        </div>
        {/* The bottom row: who it is on the left, the business's accounts in the middle, the way in for staff on the
            right. On a phone the three stack, the icons first so they are easy to reach. */}
        <div className="mt-10 flex flex-col items-center gap-5 text-sm sm:grid sm:grid-cols-[1fr_auto_1fr] sm:gap-6">
          {accounts.length > 0 && (
            <ul className="flex gap-3 sm:col-start-2 sm:row-start-1" aria-label={`${site.name} elsewhere`}>
              {accounts.map((s) => (
                <li key={s.key}>
                  <a href={social![s.key]} target="_blank" rel="noopener" aria-label={`${site.name} on ${s.name}`}
                    className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 transition-colors hover:bg-white/20">
                    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>{s.icon}</svg>
                  </a>
                </li>
              ))}
            </ul>
          )}
          <span className="opacity-70 sm:col-start-1 sm:row-start-1 sm:justify-self-start">© <CurrentYear /> {site.name}</span>
          {/* The owners' way into the editing screen, so nobody needs a bookmark (turph, 2026-10-16). Every
              template site has one. It goes to /edit (emailed-link sign-in, then the editing screen) in a new tab, so
              the site stays open behind it. Not followed by crawlers; leave it out of click tracking. */}
          <a href="/edit" target="_blank" rel="nofollow noopener" data-untracked className="inline-block py-2 underline underline-offset-4 opacity-70 hover:opacity-100 sm:col-start-3 sm:row-start-1 sm:justify-self-end">Staff login</a>
        </div>
      </div>
    </footer>
  );
}

// One short line across the very top: opening and closing news, a weather closure. Set by the
// owners in the editing screen; empty means nothing is shown.
export function NoticeBar({ message, color }: { message: string; color: Palette }) {
  return (
    <div role="status" className="px-4 py-3 text-center text-sm font-medium" style={{ background: color.brand_dark, color: color.brand_on_dark }}>
      {message}
    </div>
  );
}
