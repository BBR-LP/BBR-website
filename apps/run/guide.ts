import type { Guide, Place } from "@bbr/ui";

// The race day guide's words (bre/shared/design-journal/007). A PREVIEW DRAFT: typed here, not yet on
// the editing screen. toConfirm marks what comes from the old site and is not confirmed for this
// year. No dates, times or prices: those come from RunSignUp. Questions come from content/faq.json.

export const PLACES: Place[] = [
  { label: "Start", name: "Main Street, Lake Placid", query: "Main Street, Lake Placid, NY" },
  { label: "Finish", name: "Olympic Speed Skating Oval", query: "Olympic Speed Skating Oval, Lake Placid, NY" },
];

export const COURSE_DETAILS = [
  "The half marathon is one out-and-back loop. The marathon runs it twice, turning further out on River Road.",
  "Flat, rolling and a few hills. The longest climb is near the ski jumps on Route 73, about three tenths of a mile. The marathon gains about 1,393 feet.",
  "Mostly asphalt and well marked, with views of Whiteface Mountain and the ski jumps.",
  "Aid stations all along the way. The first has water; the rest have water, sports drink, gels, fruit and snacks.",
  "Parts of the course stay open to local traffic. On River Road, keep to the left.",
  "Everyone has six hours to finish.",
];

export const GUIDE: Guide = {
  path: "/race-day-guide",
  title: "Race day guide",
  line: "Packet pickup, parking, the course and road closures, in one place.",
  stages: [
    {
      slug: "", label: "Plan ahead", title: "Plan ahead", showEvents: true,
      parts: [
        { title: "Where to stay", toConfirm: "the host hotel", lines: ["The Golden Arrow Lakeside Resort is on Main Street."] },
        { title: "Volunteer", toConfirm: "how to sign up", lines: ["Email info@lakeplacidmarathon.com."] },
      ],
    },
    {
      slug: "day-before", label: "Day before", title: "The day before",
      parts: [
        { title: "Packet pickup", toConfirm: "place and hours", lines: ["At the Olympic Speed Skating Oval, the day before the race. Bring a photo ID."] },
        { title: "Signing up late", toConfirm: "whether entries are sold at pickup", lines: ["If places are left, you can sign up during packet pickup."] },
      ],
    },
    {
      slug: "race-day", label: "Race day", title: "Race day",
      parts: [
        { title: "Parking", toConfirm: "parking rules for race morning", lines: ["Park in any legal spot. Don't leave a car on Main Street overnight."] },
        { title: "Start and finish", lines: ["All three races start together on Main Street and finish on the Olympic speed skating oval."], places: PLACES },
        { title: "The course", toConfirm: "this year's course and maps", lines: COURSE_DETAILS },
        { title: "If you don't feel well", lines: ["Stop at an aid station or tell any race staff on the course."] },
      ],
    },
    {
      slug: "after-the-race", label: "After the race", title: "After the race",
      parts: [{ title: "Race photos", toConfirm: "where to buy this year", lines: ["Details to come."] }],
    },
    {
      slug: "spectators", label: "Spectators and neighbors", short: "Spectators", title: "Spectators and neighbors", apart: true,
      parts: [
        { title: "Where to watch", toConfirm: "suggested spots", lines: ["The start on Main Street and the finish at the Olympic oval."] },
        { title: "Road closures", toConfirm: "this year's closures and times", lines: ["On race morning some roads close or are limited, including Main Street, Mirror Lake Drive, River Road and parts of Route 73."] },
        { title: "Questions about access", lines: ["Email info@lakeplacidmarathon.com."] },
      ],
    },
  ],
};
