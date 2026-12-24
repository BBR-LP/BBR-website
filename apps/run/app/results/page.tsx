import type { Metadata } from "next";
import { ResultsPage } from "@bbr/ui";
import { getResults, getRunContent } from "../../run-content";

export const metadata: Metadata = {
  metadataBase: new URL("https://lakeplacidmarathon.com"),
  title: "Race Results | Lake Placid Marathon, Half Marathon and 10K",
  description: "Results by year for the Lake Placid Marathon, Half Marathon and 10K in Lake Placid, NY.",
  alternates: { canonical: "/results" },
};

export default async function Results() {
  const [content, results] = await Promise.all([getRunContent(), getResults()]);
  return <ResultsPage slug="run" content={content} words={{ title: "Race results", intro: results.intro, older: results.older }} years={results.years} />;
}
