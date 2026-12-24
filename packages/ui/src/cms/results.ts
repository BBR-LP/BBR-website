import { fields, singleton } from "@keystatic/core";

// Past results, newest year first: content/results.json. A new year is added after each race.
export function resultsSingleton() {
  const required = { length: { min: 1 } };
  return singleton({
    label: "Past results",
    path: "content/results",
    format: { data: "json" },
    schema: {
      intro: fields.text({ label: "Line at the top of the results page", multiline: true, validation: required }),
      older: fields.text({ label: "Line about older results", description: "Shown under the list, followed by an email link.", multiline: true, validation: required }),
      years: fields.array(
        fields.object({
          year: fields.text({ label: "Year", validation: required }),
          races: fields.array(
            fields.object({
              label: fields.text({ label: "Race", description: "For example: Marathon", validation: required }),
              url: fields.url({ label: "Link to the results", validation: { isRequired: true } }),
            }),
            { label: "Links", itemLabel: (p) => p.fields.label.value },
          ),
        }),
        { label: "Years", description: "Newest at the top. Drag to reorder.", itemLabel: (p) => p.fields.year.value },
      ),
    },
  });
}
