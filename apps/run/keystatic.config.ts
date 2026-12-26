import { config, fields, singleton, collection } from "@keystatic/core";
import { commonSingletons, guidePageSingleton, keystaticBrand, merchSingleton, photoCollection } from "@bbr/ui/cms";

// Lake Placid Marathon's editing screen. The race itself (date, events, start times, prices, whether
// registration is open) is not here: the page reads it from RunSignUp, so there is nothing to type
// and nothing to go stale. What people change here is the notice, the banner words, the questions and
// answers, the story, the merchandise words, the photos, and whether the photo upload page takes new photos. The page title, search description, sign-up link, course and
// email stay in code, changed through turph.
//
// Saves are commits to BBR-LP/BBR-website. For local testing without GitHub, run with
// NEXT_PUBLIC_KEYSTATIC_STORAGE=local: edits write to the content folder on disk and nothing is committed.
const { notice, banner, uploads } = commonSingletons({ startLabel: "", startExample: "", endLabel: "", endExample: "" });
const required = { length: { min: 1 } };

export default config({
  storage:
    process.env.NEXT_PUBLIC_KEYSTATIC_STORAGE === "local"
      ? { kind: "local" }
      : { kind: "github", repo: { owner: "BBR-LP", name: "BBR-website" }, pathPrefix: "apps/run" },
  ui: {
    brand: keystaticBrand("run"),
    // In the order things sit on the page. The race day section needs no entry: it comes from RunSignUp.
    navigation: {
      "Top of the page": ["notice", "banner", "photos"],
      "Middle of the page": ["story", "merch"],
      "Race day guide": ["guidePlan", "guideDayBefore", "guideRaceDay", "guideAfter", "guideSpectators"],
      "Bottom of the page": ["faq"],
      "Settings": ["uploads"],
    },
  },
  collections: {
    // The marathon page, like the 10K, has a home banner, a story photo, a gallery and a shared-link picture; no season cards.
    photos: photoCollection({ slots: ["home-banner", "story", "gallery", "share"] }),
  },
  singletons: {
    notice,
    banner,
    uploads,
    merch: merchSingleton(),
    guidePlan: guidePageSingleton({
      label: "Plan ahead",
      path: "content/guide-plan",
      extra: { homeLine: fields.text({ label: "Line on the home page", description: "The sentence beside the button that opens the guide.", multiline: true, validation: { length: { min: 1, max: 200 } } }) },
    }),
    guideDayBefore: guidePageSingleton({ label: "Day before", path: "content/guide-day-before" }),
    guideRaceDay: guidePageSingleton({
      label: "Race day and course",
      path: "content/guide-race-day",
      extra: {
        course: fields.text({ label: "The course", description: "Shown on the home page and on the guide's Race day page. One point per line.", multiline: true }),
        courseToConfirm: fields.text({ label: "Course: still to be confirmed", description: "Shows as a tag on the guide. Leave empty once it's right." }),
      },
    }),
    guideAfter: guidePageSingleton({ label: "After the race", path: "content/guide-after" }),
    guideSpectators: guidePageSingleton({ label: "Spectators and neighbors", path: "content/guide-spectators" }),
    faq: singleton({
      label: "Good to know (questions and answers)",
      path: "content/faq",
      format: { data: "json" },
      schema: {
        items: fields.array(
          fields.object({
            q: fields.text({ label: "Question", validation: required }),
            a: fields.text({ label: "Answer", multiline: true, validation: required }),
            stage: fields.select({
              label: "Race day guide page",
              description: "Which page of the guide also shows this question.",
              options: [
                { label: "Plan ahead", value: "" },
                { label: "Day before", value: "day-before" },
                { label: "Race day", value: "race-day" },
                { label: "After the race", value: "after-the-race" },
                { label: "Spectators and neighbors", value: "spectators" },
              ],
              defaultValue: "",
            }),
          }),
          {
            label: "Questions and answers",
            description: "Race day, start times and prices are not here: they come from the sign-up page on their own.",
            itemLabel: (props) => props.fields.q.value,
          },
        ),
      },
    }),
    story: singleton({
      label: "Story",
      path: "content/story",
      format: { data: "json" },
      schema: {
        title: fields.text({ label: "Story heading", validation: required }),
        body: fields.text({ label: "Story", multiline: true, validation: required }),
      },
    }),
  },
});
