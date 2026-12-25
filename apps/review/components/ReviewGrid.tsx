"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CAROUSEL_LIMIT, CAROUSEL_MIN, bannerCandidates, carouselCandidates, placeKey, type Action, type Decision, type Photo, type Placement, type Places, type Site } from "@/lib/types";
import type { TenantSite } from "@/lib/tenant";

type Item = Omit<Photo, "reasons">;
type Sec = { key: string; label: string; note?: string; items: Item[] };

const STATE = {
  use: { label: "Use", ring: "ring-2 ring-emerald-500", badge: "bg-emerald-600 text-white", mark: "✓" },
  keep_off: { label: "Keep off", ring: "ring-2 ring-rose-500", badge: "bg-rose-600 text-white", mark: "✕" },
  unsure: { label: "Not sure", ring: "ring-2 ring-amber-400", badge: "bg-amber-500 text-stone-900", mark: "?" },
} as const;

const niceDate = (t: string | null) =>
  t ? new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "date unknown";

// The page has two steps, always both on screen: sort the photos (Use / Keep off, section by section), then put
// them on the websites (one business at a time: its banner and its carousel).
type Step = "sort" | "place";

export function ReviewGrid({ sections, sites, initial, made, login }: { sections: Sec[]; sites: TenantSite[]; initial: { choices: Record<string, Decision>; places: Places }; made: string; login?: string }) {
  // From the customer's tenant.json. Sites whose page is on the template show the banner and carousel chosen here
  // (marked `on_template`); the others are told theirs will come later.
  const SITES = useMemo(() => sites.map((s) => s.id), [sites]);
  const SITE_NAMES = useMemo(() => Object.fromEntries(sites.map((s) => [s.id, s.name])) as Record<string, string>, [sites]);
  const ON_TEMPLATE = useMemo(() => sites.filter((s) => s.on_template).map((s) => s.id), [sites]);
  const [decisions, setDecisions] = useState(initial.choices);
  const [places, setPlaces] = useState(initial.places);
  const [step, setStep] = useState<Step>("sort");
  const [tab, setTab] = useState(sections[0]?.key ?? "");
  const [placeSite, setPlaceSite] = useState<Site>(ON_TEMPLATE[0] ?? SITES[0]);
  const [who, setWho] = useState("");
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [error, setError] = useState("");
  // Every photo (or place) with a save in flight, each tracked by itself: two quick taps on different photos do not
  // lock each other's buttons, and one failing does not undo the other on screen (audit 005, M2).
  const [inFlight, setInFlight] = useState<ReadonlySet<string>>(new Set());
  const inFlightRef = useRef<Set<string>>(new Set());
  const track = (key: string, on: boolean) => {
    if (on) inFlightRef.current.add(key);
    else inFlightRef.current.delete(key);
    setInFlight(new Set(inFlightRef.current));
  };
  const [open, setOpen] = useState<Item | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  // The photo viewer: Escape closes it, focus moves into it and goes back to the photo that opened it.
  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
      if (e.key === "Tab") {
        e.preventDefault(); // the viewer has one control
        closeRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      opener?.focus?.();
    };
  }, [open]);

  // Coming back to the page (switching tabs, unlocking the phone) or waiting on it: pick up what the other person chose.
  // Skipped while one of our own saves is in flight, so a refresh never shows a choice half-saved.
  const refresh = useCallback(async () => {
    if (inFlightRef.current.size > 0 || document.visibilityState !== "visible") return;
    try {
      const r = await fetch("/api/log", { cache: "no-store" });
      if (!r.ok || inFlightRef.current.size > 0) return;
      const j = await r.json();
      setDecisions(j.choices);
      setPlaces(j.places);
    } catch {}
  }, []);
  useEffect(() => {
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    const t = setInterval(refresh, 30_000);
    return () => {
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
      clearInterval(t);
    };
  }, [refresh]);

  useEffect(() => {
    try {
      setWho(localStorage.getItem("review-who") ?? "");
    } catch {}
  }, []);
  const saveWho = (v: string) => {
    setWho(v);
    try {
      localStorage.setItem("review-who", v);
    } catch {}
  };

  const all = useMemo(() => [...new Map(sections.flatMap((s) => s.items).map((p) => [p.sha256, p])).values()], [sections]);
  // Only camera originals can go on a website (publish takes nothing else), so only they are chosen and counted.
  // Small copies are shown so someone can find the original, with no choice to make.
  const choosable = useMemo(() => all.filter((p) => p.kind === "camera"), [all]);
  const count = (a: Action) => choosable.filter((p) => decisions[p.sha256]?.action === a).length;
  // Chosen, for the counters and the "not chosen yet" filter: a Use on a photo showing children counts only once it
  // carries the OK (a Use made before the photo was flagged carries none).
  const chosen = (p: Item) => {
    const d = decisions[p.sha256];
    return !!d && !(d.action === "use" && p.people === "minors" && !d.children_ok);
  };
  const decided = choosable.filter(chosen).length;
  // For each business: the photos it can use, its banner, its story photo and its carousel.
  const placing = SITES.map((site) => {
    const candidates = carouselCandidates(all, decisions, site); // every photo chosen Use for it, wide ones first
    const wide = new Set(bannerCandidates(all, decisions, site).map((p) => p.sha256));
    const bannerLine = places[placeKey(site, "home-banner")];
    const carouselLine = places[placeKey(site, "gallery")];
    const banner = candidates.find((p) => p.sha256 === bannerLine?.sha);
    const storyLine = places[placeKey(site, "story")];
    const story = candidates.find((p) => p.sha256 === storyLine?.sha);
    const carousel = (carouselLine?.shas ?? []).map((sha) => candidates.find((p) => p.sha256 === sha)).filter((p): p is Item => !!p);
    return { site, candidates, wide, banner, bannerLine, story, storyLine, carousel, carouselLine };
  });
  const here = placing.find((x) => x.site === placeSite)!;
  const section = step === "sort" ? (sections.find((s) => s.key === tab) ?? sections[0]) : undefined;
  const shown = section ? section.items.filter((p) => !onlyOpen || (p.kind === "camera" && !chosen(p))) : [];
  const go = (next: Step) => {
    setStep(next);
    window.scrollTo({ top: 0 });
  };

  async function decide(p: Item, action: Action, extra: { site?: Site | null; note?: string } = {}) {
    if (!who.trim()) {
      setError("Type your first name at the top first, so we know who chose.");
      return;
    }
    setError("");
    const prev = decisions[p.sha256];
    const undo = () => setDecisions((d) => {
      const n = { ...d };
      if (prev) n[p.sha256] = prev;
      else delete n[p.sha256];
      return n;
    });
    const site = extra.site ?? decisions[p.sha256]?.site ?? p.site;
    // Same rule as the decide route: a Use on a photo showing children is that photo's OK.
    const children_ok = action === "use" && p.people === "minors" ? true : undefined;
    const optimistic: Decision = { at: new Date().toISOString(), who: who.trim(), sha: p.sha256, action, site, note: extra.note, children_ok };
    setDecisions((d) => {
      const n = { ...d };
      if (action === "clear") delete n[p.sha256];
      else n[p.sha256] = optimistic;
      return n;
    });
    track(p.sha256, true);
    try {
      const r = await fetch("/api/decide", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ who: who.trim(), sha: p.sha256, action, site, note: extra.note }),
      });
      const body = await r.json();
      if (r.status === 401 || body.signedOut) {
        undo();
        setError("SIGNED_OUT");
        return;
      }
      if (!r.ok) throw new Error(body.error ?? "Not saved");
    } catch (e) {
      undo();
      setError(`Not saved: ${(e as Error).message}. Please try again.`);
    } finally {
      track(p.sha256, false);
    }
  }

  // One "place" line: the banner (one photo) or the carousel (the whole list). Shown at once, undone if not saved.
  async function place(site: Site, line: Pick<Placement, "slot" | "sha" | "shas">, busy: string) {
    if (!who.trim()) {
      setError("Type your first name at the top first, so we know who chose.");
      return;
    }
    setError("");
    const key = placeKey(site, line.slot);
    const prev = places[key];
    const undo = () => setPlaces((x) => {
      const n = { ...x };
      if (prev) n[key] = prev;
      else delete n[key];
      return n;
    });
    setPlaces((x) => ({ ...x, [key]: { at: new Date().toISOString(), who: who.trim(), action: "place", site, ...line } }));
    track(busy, true);
    try {
      const r = await fetch("/api/decide", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ who: who.trim(), action: "place", site, ...line }),
      });
      const body = await r.json();
      if (r.status === 401 || body.signedOut) {
        undo();
        setError("SIGNED_OUT");
        return;
      }
      if (!r.ok) throw new Error(body.error ?? "Not saved");
    } catch (e) {
      undo();
      setError(`Not saved: ${(e as Error).message}. Please try again.`);
    } finally {
      track(busy, false);
    }
  }
  const makeBanner = (p: Item, site: Site) => place(site, { slot: "home-banner", sha: p.sha256 }, p.sha256);
  const makeStory = (p: Item, site: Site) => place(site, { slot: "story", sha: p.sha256 }, p.sha256);
  const toggleCarousel = (p: Item, site: Site, current: Item[]) => {
    const inIt = current.some((x) => x.sha256 === p.sha256);
    const shas = inIt ? current.filter((x) => x.sha256 !== p.sha256).map((x) => x.sha256) : [...current.map((x) => x.sha256), p.sha256];
    return place(site, { slot: "gallery", shas }, p.sha256);
  };

  const bar = (a: Action, color: string) => (
    <div className={color} style={{ width: `${(count(a) / Math.max(choosable.length, 1)) * 100}%` }} />
  );

  return (
    <div>
      <header className="z-20 border-b border-stone-200 bg-white/95 backdrop-blur sm:sticky sm:top-0">
        <div className="mx-auto max-w-6xl px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-lg font-semibold leading-tight">Photo review</h1>
              <p className="text-sm text-stone-600">
                {decided} of {choosable.length} chosen · {count("use")} use · {count("keep_off")} keep off · {count("unsure")} not sure
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            {login && (
              <form method="post" action="/api/auth/logout" className="text-sm text-stone-600">
                Signed in as {login} ·{" "}
                <button type="submit" className="underline">Sign out</button>
              </form>
            )}
            <label className="flex items-center gap-2 text-sm">
              <span className="text-stone-600">Your first name</span>
              <input
                id="who"
                value={who}
                onChange={(e) => saveWho(e.target.value)}
                className="w-32 rounded-md border border-stone-300 px-3 py-2 text-base"
                autoComplete="given-name"
              />
            </label>
            </div>
          </div>
          <nav className="mt-3 grid grid-cols-2 gap-2" aria-label="Steps">
            {([
              ["sort", "Step 1", "Sort the photos", `${decided} of ${choosable.length} chosen`],
              ["place", "Step 2", "Put them on the websites", `${placing.filter((x) => ON_TEMPLATE.includes(x.site) && x.banner).length} of ${ON_TEMPLATE.length} banners chosen`],
            ] as const).map(([key, n, label, sub]) => {
              const on = step === key;
              return (
                <button
                  key={key}
                  onClick={() => go(key)}
                  aria-pressed={on}
                  className={`rounded-lg border px-3 py-2 text-left ${on ? "border-sky-800 bg-sky-800 text-white" : "border-stone-300 bg-white"}`}
                >
                  <span className={`block text-xs ${on ? "text-sky-200" : "text-stone-500"}`}>{n}</span>
                  <span className="block font-semibold leading-tight">{label}</span>
                  <span className={`block text-xs ${on ? "text-sky-100" : "text-stone-600"}`}>{sub}</span>
                </button>
              );
            })}
          </nav>
          {step === "sort" && (
            <>
              <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-stone-200" role="progressbar" aria-valuenow={decided} aria-valuemax={choosable.length}>
                {bar("use", "bg-emerald-500")}
                {bar("keep_off", "bg-rose-500")}
                {bar("unsure", "bg-amber-400")}
              </div>
              <nav className="mt-3 flex flex-wrap gap-1.5" aria-label="Sections">
                {sections.map((s) => {
                  const total = s.items.filter((p) => p.kind === "camera").length;
                  const done = s.items.filter((p) => p.kind === "camera" && chosen(p)).length;
                  const on = s.key === section?.key;
                  return (
                    <button
                      key={s.key}
                      onClick={() => setTab(s.key)}
                      aria-pressed={on}
                      className={`rounded-full border px-3 py-1.5 text-sm sm:px-4 sm:py-2 ${on ? "border-stone-900 bg-stone-900 text-white" : "border-stone-300 bg-white"}`}
                    >
                      {s.label} <span className={on ? "text-stone-300" : "text-stone-500"}>{total ? `${done}/${total}` : s.items.length}</span>
                    </button>
                  );
                })}
              </nav>
            </>
          )}
          {step === "place" && (
            <nav className="mt-3 flex flex-wrap gap-1.5" aria-label="Businesses">
              {placing.map((x) => {
                const on = x.site === placeSite;
                const later = !ON_TEMPLATE.includes(x.site);
                return (
                  <button
                    key={x.site}
                    onClick={() => setPlaceSite(x.site)}
                    aria-pressed={on}
                    className={`rounded-full border px-3 py-1.5 text-sm sm:px-4 sm:py-2 ${on ? "border-stone-900 bg-stone-900 text-white" : "border-stone-300 bg-white"} ${later && !on ? "text-stone-500" : ""}`}
                  >
                    {SITE_NAMES[x.site]}{" "}
                    <span className={on ? "text-stone-300" : "text-stone-500"}>
                      {later ? "(later)" : `${x.banner ? "banner ✓" : "no banner"} · ${x.story ? "story ✓" : "no story"} · ${x.carousel.length}/${CAROUSEL_LIMIT}`}
                    </span>
                  </button>
                );
              })}
            </nav>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-5">
        {error && (
          <p role="alert" className="mb-4 rounded-md border border-rose-300 bg-rose-50 px-4 py-3 text-rose-800">
            {error === "SIGNED_OUT" ? (
              <>Your sign-in has run out, so that choice was not saved. <a href="/" className="font-semibold underline">Sign in again</a> (we email you a new link), then tap it once more.</>
            ) : (
              error
            )}
          </p>
        )}
        {section?.note && <p className="mb-4 max-w-3xl text-stone-700">{section.note}</p>}
        {step === "place" && (
          <div className="space-y-8">
            <h2 className="text-xl font-semibold">{SITE_NAMES[here.site]}</h2>
            {!ON_TEMPLATE.includes(here.site) && (
              <p className="text-sm text-stone-600">This website does not show a banner or carousel from here yet. Your choices are kept for when it does.</p>
            )}
            <section aria-labelledby="banner-now">
              <h3 id="banner-now" className="font-semibold">Banner <span className="font-normal text-stone-600">· the big photo at the top of the home page</span></h3>
              {here.banner ? (
                <div className="mt-2 max-w-2xl rounded-xl bg-white p-3 ring-2 ring-sky-600">
                  <p className="text-sm text-sky-900">
                    Chosen by {here.bannerLine!.who}, {new Date(here.bannerLine!.at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                  </p>
                  <div className="mt-2 flex items-end gap-3">
                    <figure className="min-w-0 flex-[3]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/api/thumb/${here.banner.sha256}`} alt={here.banner.scene_text ?? "The chosen banner"} className="aspect-[8/3] w-full rounded-md bg-stone-200 object-cover" />
                      <figcaption className="mt-1 text-xs text-stone-500">On a computer</figcaption>
                    </figure>
                    <figure className="min-w-0 flex-1">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/api/thumb/${here.banner.sha256}`} alt="" className="aspect-[3/4] w-full rounded-md bg-stone-200 object-cover" />
                      <figcaption className="mt-1 text-xs text-stone-500">On a phone</figcaption>
                    </figure>
                  </div>
                  {!here.banner.scene_text && (
                    <p className="mt-2 text-sm text-amber-800">This photo has no description yet. It needs one in the editing screen before it can show on the website.</p>
                  )}
                </div>
              ) : (
                <p className="mt-2 rounded-md bg-stone-100 px-4 py-3 text-sm text-stone-700">No banner chosen yet. Choose one from the photos below (only wide photos can be the banner).</p>
              )}
            </section>
            <section aria-labelledby="story-now">
              <h3 id="story-now" className="font-semibold">Story photo <span className="font-normal text-stone-600">· beside the few lines about the business, further down the home page</span></h3>
              {here.story ? (
                <div className="mt-2 flex max-w-2xl items-center gap-3 rounded-xl bg-white p-3 ring-2 ring-sky-600">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/thumb/${here.story.sha256}`} alt={here.story.scene_text ?? "The chosen story photo"} className="aspect-[4/3] w-48 shrink-0 rounded-md bg-stone-200 object-cover" />
                  <p className="text-sm text-sky-900">
                    Chosen by {here.storyLine!.who}, {new Date(here.storyLine!.at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                  </p>
                </div>
              ) : (
                <p className="mt-2 rounded-md bg-stone-100 px-4 py-3 text-sm text-stone-700">No story photo chosen yet. Choose one from the photos below (only wide photos can be the story photo).</p>
              )}
            </section>
            <section aria-labelledby="carousel-now">
              <h3 id="carousel-now" className="font-semibold">
                Carousel <span className="font-normal text-stone-600">· the photos that turn on their own, below the booking section · {here.carousel.length} chosen, {CAROUSEL_MIN} to {CAROUSEL_LIMIT}</span>
              </h3>
              <ul className="mt-2 grid max-w-2xl grid-cols-5 gap-2">
                {Array.from({ length: CAROUSEL_LIMIT }, (_, i) => here.carousel[i]).map((p, i) =>
                  p ? (
                    <li key={p.sha256}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/api/thumb/${p.sha256}`} alt={p.scene_text ?? "A carousel photo"} className="aspect-[4/3] w-full rounded-md bg-stone-200 object-cover ring-2 ring-sky-600" />
                    </li>
                  ) : (
                    <li key={`empty-${i}`} className="aspect-[4/3] rounded-md border border-dashed border-stone-300" aria-label="Empty place" />
                  ),
                )}
              </ul>
              {here.carousel.length > 0 && here.carousel.length < CAROUSEL_MIN && (
                <p className="mt-2 rounded-md bg-amber-50 px-4 py-3 text-sm text-amber-900">
                  Choose at least {CAROUSEL_MIN}. Until then the website shows {sites.find((s) => s.id === here.site)?.stand_ins ? "its stand-in photos instead" : "no carousel"}.
                </p>
              )}
              {here.carouselLine && here.carousel.length > 0 && (
                <p className="mt-1 text-xs text-stone-500">Last changed by {here.carouselLine.who}, {new Date(here.carouselLine.at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</p>
              )}
            </section>
            <section aria-labelledby="use-photos">
              <h3 id="use-photos" className="font-semibold">
                Photos chosen Use for this business <span className="font-normal text-stone-600">· {here.candidates.length}</span>
              </h3>
              {here.candidates.length === 0 ? (
                <p className="mt-2 text-sm text-stone-600">
                  None yet.{" "}
                  <button className="font-semibold underline" onClick={() => { setTab(here.site); go("sort"); }}>Sort {SITE_NAMES[here.site]}&apos;s photos first</button>.
                </p>
              ) : (
                <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {here.candidates.map((p) => {
                    const isBanner = p.sha256 === here.banner?.sha256;
                    const isStory = p.sha256 === here.story?.sha256;
                    const inCarousel = here.carousel.some((x) => x.sha256 === p.sha256);
                    const full = here.carousel.length >= CAROUSEL_LIMIT;
                    const canBanner = here.wide.has(p.sha256);
                    return (
                      <article key={p.sha256} className={`overflow-hidden rounded-xl bg-white shadow-sm ${isBanner || isStory || inCarousel ? "ring-2 ring-sky-600" : "ring-1 ring-stone-200"}`}>
                        <button className="block w-full bg-stone-200" onClick={() => setOpen(p)} aria-label="See the photo larger">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={`/api/thumb/${p.sha256}`} alt={p.scene_text ?? "A photo chosen Use"} loading="lazy" className="aspect-[4/3] w-full object-cover" />
                        </button>
                        <div className="space-y-2 p-3">
                          <p className="text-sm font-semibold">
                            {niceDate(p.taken)}
                            {p.hero && <span className="ml-2 rounded bg-sky-100 px-2 py-0.5 text-xs font-medium text-sky-800">good for a big banner</span>}
                          </p>
                          {p.scene_text && <p className="text-sm text-stone-700">{p.scene_text}</p>}
                          <div className="grid grid-cols-2 gap-2">
                            {canBanner ? (
                              <button
                                disabled={isBanner || inFlight.has(p.sha256)}
                                aria-pressed={isBanner}
                                onClick={() => makeBanner(p, here.site)}
                                className={`min-h-12 rounded-lg border px-2 py-2 text-sm font-semibold ${isBanner ? "border-sky-700 bg-sky-700 text-white" : "border-stone-300 bg-white"}`}
                              >
                                {isBanner ? "✓ The banner" : "Make this the banner"}
                              </button>
                            ) : (
                              <p className="flex min-h-12 items-center justify-center rounded-lg bg-stone-50 px-2 text-center text-xs text-stone-500">Too narrow for the banner or story photo</p>
                            )}
                            <button
                              disabled={inFlight.has(p.sha256) || (!inCarousel && full)}
                              aria-pressed={inCarousel}
                              onClick={() => toggleCarousel(p, here.site, here.carousel)}
                              className={`min-h-12 rounded-lg border px-2 py-2 text-sm font-semibold disabled:opacity-50 ${inCarousel ? "border-sky-700 bg-sky-700 text-white" : "border-stone-300 bg-white"}`}
                            >
                              {inCarousel ? "✓ In the carousel · take out" : full ? `Carousel is full (${CAROUSEL_LIMIT})` : "Add to the carousel"}
                            </button>
                            {canBanner && (
                              <button
                                disabled={isStory || inFlight.has(p.sha256)}
                                aria-pressed={isStory}
                                onClick={() => makeStory(p, here.site)}
                                className={`col-span-2 min-h-12 rounded-lg border px-2 py-2 text-sm font-semibold ${isStory ? "border-sky-700 bg-sky-700 text-white" : "border-stone-300 bg-white"}`}
                              >
                                {isStory ? "✓ The story photo" : "Make this the story photo"}
                              </button>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}
        {section && (<>
        <label className="mb-4 flex items-center gap-2 text-sm text-stone-700">
          <input type="checkbox" checked={onlyOpen} onChange={(e) => setOnlyOpen(e.target.checked)} className="size-5" />
          Show only the ones I have not chosen yet
        </label>

        {shown.length === 0 && <p className="rounded-md bg-emerald-50 px-4 py-6 text-emerald-900">Everything in this section has been chosen.</p>}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((p) => {
            const d = decisions[p.sha256];
            const st = d ? STATE[d.action as keyof typeof STATE] : null;
            const needsSite = !p.site;
            const chosenSite = d?.site ?? p.site ?? "";
            const kids = p.people === "minors";
            const copy = p.kind !== "camera";
            return (
              <article key={p.sha256} className={`overflow-hidden rounded-xl bg-white shadow-sm ${st && !copy ? st.ring : "ring-1 ring-stone-200"}`}>
                <button className="relative block w-full bg-stone-200" onClick={() => setOpen(p)} aria-label="See the photo larger">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/thumb/${p.sha256}`} alt={p.scene_text ?? "A photo to review"} loading="lazy" className={`aspect-[4/3] w-full object-contain ${d?.action === "keep_off" ? "opacity-50" : ""}`} />
                  {copy && (
                    <span className="absolute left-2 top-2 flex items-center gap-1.5 rounded-full bg-rose-600 px-3 py-1 text-sm font-semibold text-white shadow">
                      <span aria-hidden>⊘</span>
                      Can&apos;t go on the website
                    </span>
                  )}
                  {st && !copy && (
                    <span className={`absolute left-2 top-2 flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold shadow ${st.badge}`}>
                      <span aria-hidden>{st.mark}</span>
                      {st.label}
                    </span>
                  )}
                </button>
                <div className="space-y-3 p-3">
                  <div>
                    <p className="text-sm font-semibold">
                      {niceDate(p.taken)}
                      {p.hero && <span className="ml-2 rounded bg-sky-100 px-2 py-0.5 text-xs font-medium text-sky-800">good for a big banner</span>}
                      {kids && <span className="ml-2 rounded bg-orange-100 px-2 py-0.5 text-xs font-medium text-orange-800">children</span>}
                    </p>
                    {p.scene_text && <p className="mt-1 text-sm text-stone-700">{p.scene_text}</p>}
                    {p.site && <p className="mt-1 text-xs text-stone-500">Proposed for {SITE_NAMES[p.site]}</p>}
                  </div>

                  {copy && (
                    <p role="note" className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-900">
                      <strong>Can&apos;t go on the website.</strong> This is a small copy (saved from Facebook, a message or a screenshot), not the original. If you have the original, upload it and it will show up in its business&apos;s list to choose.
                    </p>
                  )}
                  {!copy && needsSite && (
                    <label className="block text-sm">
                      <span className="text-stone-600">Which business?</span>
                      <select
                        value={chosenSite}
                        onChange={(e) => decide(p, d?.action && d.action !== "clear" ? d.action : "unsure", { site: (e.target.value || null) as Site | null, note: d?.note })}
                        className="mt-1 w-full rounded-md border border-stone-300 bg-white px-3 py-2.5 text-base"
                      >
                        <option value="">Choose…</option>
                        {SITES.map((s) => (
                          <option key={s} value={s}>{SITE_NAMES[s]}</option>
                        ))}
                      </select>
                    </label>
                  )}

                  {!copy && <div className="grid grid-cols-3 gap-2">
                    {(["use", "keep_off", "unsure"] as const).map((a) => {
                      // A Use made before the photo was flagged as showing children carries no OK: show it as not
                      // chosen yet, so one tap on "OK to use" records the OK instead of clearing the choice.
                      const on = d?.action === a && !(a === "use" && kids && !d?.children_ok);
                      const color = a === "use" ? "bg-emerald-600 text-white border-emerald-600" : a === "keep_off" ? "bg-rose-600 text-white border-rose-600" : "bg-amber-400 text-stone-900 border-amber-400";
                      return (
                        <button
                          key={a}
                          aria-pressed={on}
                          disabled={inFlight.has(p.sha256) || (a === "use" && needsSite && !chosenSite)}
                          onClick={() => decide(p, on ? "clear" : a, { site: chosenSite || null, note: d?.note })}
                          className={`min-h-12 rounded-lg border px-2 py-2.5 text-sm font-semibold disabled:opacity-40 ${on ? color : "border-stone-300 bg-white"}`}
                        >
                          {a === "use" ? (kids ? "OK to use" : "Use") : STATE[a].label}
                        </button>
                      );
                    })}
                  </div>}

                  {!copy && (needsSite || d?.action === "unsure") && (
                    <input
                      defaultValue={d?.note ?? ""}
                      placeholder="A short note (what is this?)"
                      aria-label="A short note"
                      onBlur={(e) => e.target.value !== (d?.note ?? "") && decide(p, d?.action && d.action !== "clear" ? d.action : "unsure", { site: chosenSite || null, note: e.target.value })}
                      className="w-full rounded-md border border-stone-300 px-3 py-2.5 text-base"
                    />
                  )}
                  {d && !copy && (
                    <p className="text-xs text-stone-500">
                      {d.who}, {new Date(d.at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                      {d.note ? ` · “${d.note}”` : ""}
                    </p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
        {(SITES as readonly string[]).includes(section.key) && (
          <button
            onClick={() => { setPlaceSite(section.key as Site); go("place"); }}
            className="mt-6 w-full rounded-lg border border-sky-300 bg-sky-50 px-4 py-3 text-left font-semibold text-sky-900 sm:w-auto"
          >
            Next: {section.label}&apos;s banner and carousel →
          </button>
        )}
        </>)}
        <p className="mt-8 text-xs text-stone-500">Sorted {new Date(made).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}. Every choice is saved as you tap, with your name and the time.</p>
      </main>

      {open && (
        <div className="fixed inset-0 z-30 flex flex-col bg-black/90 p-4" onClick={() => setOpen(null)} role="dialog" aria-modal="true" aria-label="Photo">
          <button ref={closeRef} onClick={() => setOpen(null)} className="self-end rounded-md bg-white/90 px-4 py-2 text-base font-semibold text-stone-900" aria-label="Close the photo">Close ✕</button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/thumb/${open.sha256}`} alt={open.scene_text ?? ""} className="min-h-0 flex-1 object-contain" />
          <p className="pt-3 text-center text-white">{niceDate(open.taken)}{open.scene_text ? ` · ${open.scene_text}` : ""} · tap to close</p>
        </div>
      )}
    </div>
  );
}
