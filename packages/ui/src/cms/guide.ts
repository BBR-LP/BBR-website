import { fields, singleton, type ComponentSchema } from "@keystatic/core";

// One editing-screen form per race day guide page (bre/shared/design-journal/007). Each is a list of
// parts; emptying the list and the questions for a page takes it out of the guide's navigation.
export function guidePageSingleton<Extra extends Record<string, ComponentSchema> = Record<never, never>>(opts: { label: string; path: `content/${string}`; extra?: Extra }) {
  return singleton({
    label: opts.label,
    path: opts.path,
    format: { data: "json" },
    schema: {
      ...(opts.extra as Extra),
      parts: fields.array(
        fields.object({
          title: fields.text({ label: "Heading", validation: { length: { min: 1 } } }),
          text: fields.text({ label: "Text", description: "Start a new line for a new paragraph. Don't type race dates, start times or prices: they come from the sign-up page. A part with no text is not shown.", multiline: true }),
          toConfirm: fields.text({ label: "Still to be confirmed", description: "Shows as a tag above the text. Leave empty once the text is right for this year." }),
          map: fields.checkbox({ label: "Show the start and finish map here", defaultValue: false }),
        }),
        { label: "Parts of this page", itemLabel: (props) => props.fields.title.value },
      ),
    },
  });
}
