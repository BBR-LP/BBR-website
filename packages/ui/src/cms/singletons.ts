import { fields, singleton } from "@keystatic/core";

// The editing-screen settings every rental site shares (bre/shared/cms-journal/004): the notice at
// the top, the banner words, season, questions and answers, phone number, and the story. Each
// app adds its own hours and prices. Email stays out: it is not editable (turph, 2026-10-16).
// Files land in the app's content folder, e.g. content/notice.json.

const json = { data: "json" } as const;
const required = { length: { min: 1 } };

// Merchandise (Run and the 10K only, turph 2026-12-05): the headline and the line beside the store button. The store
// link itself is the race's RunSignUp store and stays in code.
export function merchSingleton() {
  return singleton({
    label: "Merchandise",
    path: "content/merch",
    format: json,
    schema: {
      title: fields.text({
        label: "Headline",
        description: "A few big words. Short.",
        validation: { length: { min: 1, max: 60 } },
      }),
      line: fields.text({
        label: "Line beside the button",
        description: "One or two sentences on what's in the store. No prices: the store shows those.",
        multiline: true,
        validation: { length: { min: 1, max: 200 } },
      }),
    },
  });
}

export function commonSingletons(opts: { startLabel: string; startExample: string; endLabel: string; endExample: string }) {
  return {
    // The words at the top of the page (turph, 2026-12-05): the small line above the headline, the big headline
    // over the banner photo and the line under it. The small line is also the page's main heading for search
    // engines, so its description asks for what you offer and where.
    banner: singleton({
      label: "Banner words",
      path: "content/banner",
      format: json,
      schema: {
        heading: fields.text({
          label: "Small line above the headline",
          description: "The short colored line over the big headline. Search engines read it as the page's main title, so say what you offer and where, for example: Mirror Lake boat rental on Main Street.",
          validation: { length: { min: 1, max: 90 } },
        }),
        headline: fields.text({
          label: "Headline",
          description: "The big words over the banner photo. Short: one sentence.",
          validation: { length: { min: 1, max: 80 } },
        }),
        line: fields.text({
          label: "Line under the headline",
          description: "One sentence saying what you offer.",
          multiline: true,
          validation: { length: { min: 1, max: 200 } },
        }),
      },
    }),
    notice: singleton({
      label: "Notice at the top of the page",
      path: "content/notice",
      format: json,
      schema: {
        message: fields.text({
          label: "Message",
          description:
            "One short line across the top of every page: opening or closing news, or a closed-for-weather note. Leave empty to show nothing. Clear it when it is no longer true.",
          validation: { length: { max: 140 } },
        }),
      },
    }),
    season: singleton({
      label: "Season",
      path: "content/season",
      format: json,
      schema: {
        opens: fields.text({ label: opts.startLabel, description: `For example: ${opts.startExample}`, validation: required }),
        closes: fields.text({ label: opts.endLabel, description: `For example: ${opts.endExample}`, validation: required }),
      },
    }),
    faq: singleton({
      label: "Good to know (questions and answers)",
      path: "content/faq",
      format: json,
      schema: {
        items: fields.array(
          fields.object({
            q: fields.text({ label: "Question", validation: required }),
            a: fields.text({ label: "Answer", multiline: true, validation: required }),
          }),
          {
            label: "Questions and answers",
            description: "The season question is added for you from the Season and Hours settings.",
            itemLabel: (props) => props.fields.q.value,
          },
        ),
      },
    }),
    uploads: singleton({
      label: "Photo uploads on or off",
      path: "content/uploads",
      format: json,
      schema: {
        open: fields.checkbox({
          label: "Accept photo uploads",
          description: "Turn this off to stop new photos coming in, for example if someone is sending junk. It takes about a minute to take effect. Turn it back on any time.",
          defaultValue: true,
        }),
      },
    }),
    contact: singleton({
      label: "Phone number",
      path: "content/contact",
      format: json,
      schema: {
        phone: fields.text({ label: "Phone", description: "For example: 518-524-7890", validation: { length: { min: 10 } } }),
      },
    }),
    story: singleton({
      label: "Story",
      path: "content/story",
      format: json,
      schema: {
        title: fields.text({ label: "Story heading", validation: required }),
        body: fields.text({ label: "Story", multiline: true, validation: required }),
      },
    }),
  };
}
