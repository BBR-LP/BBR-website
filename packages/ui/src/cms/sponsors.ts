import { collection, fields, singleton } from "@keystatic/core";
import { SPONSOR_LEVELS } from "../template/sponsor-records";

// One record per sponsor: content/sponsors/<name>/index.json and the logo in public/sponsor-logos/<name>/.
export function sponsorCollection() {
  return collection({
    label: "Sponsors",
    path: "content/sponsors/*/",
    slugField: "name",
    format: { data: "json" },
    entryLayout: "form",
    columns: ["level", "showing"],
    schema: {
      name: fields.slug({ name: { label: "Sponsor's name", validation: { length: { min: 1 } } } }),
      logo: fields.image({
        label: "Logo",
        description: "The largest copy the sponsor can send. It is shown whole, on white. Without one, the name is shown.",
        directory: "public/sponsor-logos",
        publicPath: "/sponsor-logos/",
      }),
      level: fields.select({ label: "Level", options: SPONSOR_LEVELS.map((l) => ({ ...l })), defaultValue: "partner" }),
      website: fields.url({ label: "Website", description: "Where the logo goes when clicked. Start it with https://" }),
      about: fields.text({ label: "About them", description: "One or two sentences, shown on the sponsors page. Optional.", multiline: true, validation: { length: { max: 240 } } }),
      perk: fields.text({ label: "Offer for runners", description: "Only if the sponsor offers one, for example a race weekend discount.", validation: { length: { max: 120 } } }),
      showing: fields.checkbox({ label: "Show on the website", description: "Untick to hide a sponsor without deleting them.", defaultValue: true }),
    },
  });
}

export function sponsorWordsSingleton() {
  return singleton({
    label: "Sponsors page words",
    path: "content/sponsor-words",
    format: { data: "json" },
    schema: {
      intro: fields.text({ label: "Thank-you at the top of the sponsors page", multiline: true, validation: { length: { min: 1, max: 300 } } }),
      invite: fields.text({ label: "Become a sponsor", description: "Shown beside the email button. No prices unless they are current.", multiline: true, validation: { length: { min: 1, max: 300 } } }),
    },
  });
}
