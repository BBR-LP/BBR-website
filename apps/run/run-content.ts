import { createReader } from "@keystatic/core/reader";
import { pickGallery, pickPhotos, readPhotoRecords, readSponsors, type SiteContent } from "@bbr/ui";
import keystaticConfig from "./keystatic.config";

// Lake Placid Marathon's page. The race itself (date, the Marathon, Half Marathon and 10K, start times,
// prices, whether registration is open) is read live from RunSignUp (race 53467) by the template; nothing
// about it is typed here. What the owners change (notice, banner words, questions, story, merchandise
// words, photos) is read from ./content, edited at /keystatic. Everything else changes through turph:
// the page title, search description (in @bbr/ui), sign-up link, course and email. Facts come from the
// live site (bre/run/research/003-content-inventory.md, pulled 2026-10-13); wording is a draft for Greg
// and Kristen to react to (titles and headings: Clients #60).

const reader = createReader(process.cwd(), keystaticConfig);

const SIGN_UP = "https://runsignup.com/Race/NY/LakePlacid/LakePlacidMarathonandHalf";
// The race's store on RunSignUp (shared/merch-journal/001): the Merchandise section links here.
const STORE = "https://runsignup.com/Race/Store/NY/LakePlacid/LakePlacidMarathonandHalf";

const need = <T>(value: T | null, name: string): T => {
  if (value === null) throw new Error(`Missing content/${name}.json; add it or restore it from git history.`);
  return value;
};

export async function getRunContent(): Promise<SiteContent> {
  const [notice, banner, merch, faq, story] = await Promise.all([reader.singletons.notice.read(), reader.singletons.banner.read(), reader.singletons.merch.read(), reader.singletons.faq.read(), reader.singletons.story.read()]);
  const m = need(merch, "merch");
  const b = need(banner, "banner");
  const f = need(faq, "faq");
  const st = need(story, "story");

  // A photo chosen on the review page or in the editing screen replaces the stand-in for that spot.
  const photoRecords = await readPhotoRecords(reader.collections.photos);
  const picks = pickPhotos(photoRecords);

  return {
    notice: notice?.message?.trim() || undefined,
    title: "Lake Placid Marathon, Half Marathon and 10K | Lake Placid, NY",
    shareImage: picks.share?.src,
    nav: [{ label: "Race day", href: "#race" }, { label: "The race", href: "#story" }, { label: "The course", href: "#location" }, { label: "Good to know", href: "#good-to-know" }, { label: "Sponsors", href: "/sponsors" }],
    cta: "Register",
    ctaHref: SIGN_UP,
    hero: {
      photo: picks["home-banner"] ?? { brief: "Runners at the start line on Main Street" },
      heading: b.heading,
      headline: b.headline,
      line: b.line,
    },
    raceId: 53467,
    story: { photo: picks.story ?? { brief: "A runner on the course with the ski jumps behind" }, title: st.title, body: st.body },
    sponsors: await readSponsors(reader.collections.sponsors),
    gallery: { title: "Race day in Lake Placid", photos: pickGallery(photoRecords) },
    merch: { title: m.title, line: m.line, href: STORE, cta: "Visit the store", tone: "primary" }, // pale blue: Run's pale red read pink
    location: {
      kind: "course",
      title: "The course",
      intro: "All three races start together on Main Street and finish on the Olympic speed skating oval.",
      places: [
        { label: "Start", name: "Main Street, Lake Placid", query: "Main Street, Lake Placid, NY" },
        { label: "Finish", name: "Olympic Speed Skating Oval", query: "Olympic Speed Skating Oval, Lake Placid, NY" },
      ],
      details: [
        "The half marathon is one out-and-back loop. The marathon runs it twice, turning further out on River Road.",
        "Flat, rolling and a few hills. The longest climb is near the ski jumps on Route 73, about three tenths of a mile. The marathon gains about 1,393 feet.",
        "Mostly asphalt and well marked, with views of Whiteface Mountain and the ski jumps.",
        "Aid stations all along the way. The first has water; the rest have water, sports drink, gels, fruit and snacks.",
        "Parts of the course stay open to local traffic. On River Road, keep to the left.",
        "Everyone has six hours to finish.",
      ],
      maps: [], // the old site's maps are 2024 files; none until the 2027 course maps are confirmed
    },
    goodToKnow: f.items.map((i) => ({ q: i.q, a: i.a })),
    // The email is not editable (turph, 2026-10-16): it stays here. The only address on the old site.
    contact: { email: "info@lakeplacidmarathon.com" },
    social: { facebook: "https://www.facebook.com/LakePlacidMarathonandHalf/", instagram: "https://www.instagram.com/lpmarathon/" },
  };
}

// The /sponsors page's own words (the sponsors themselves come with the home page content).
export async function getSponsorWords() {
  return need(await reader.singletons.sponsorWords.read(), "sponsor-words");
}
