import type { Metadata } from "next";
import { SponsorsPage } from "@bbr/ui";
import { getRunContent, getSponsorWords } from "../../run-content";

export const metadata: Metadata = {
  metadataBase: new URL("https://lakeplacidmarathon.com"),
  title: "Sponsors | Lake Placid Marathon",
  description: "The businesses and organizations that support the Lake Placid Marathon and Half Marathon, and how to become a sponsor.",
  alternates: { canonical: "/sponsors" },
};

export default async function Sponsors() {
  const [content, words] = await Promise.all([getRunContent(), getSponsorWords()]);
  return <SponsorsPage slug="run" content={content} sponsors={content.sponsors ?? []} words={{ title: "Our sponsors", ...words }} />;
}
