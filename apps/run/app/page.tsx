import { SitePage, siteMetadata } from "@bbr/ui";
import { getRunContent } from "../run-content";

// indexable: false until go-live (the live lakeplacidmarathon.com is still the old WordPress site).
export async function generateMetadata() {
  return siteMetadata("run", await getRunContent(), { indexable: false });
}

export default async function Home() {
  return <SitePage slug="run" content={await getRunContent()} />;
}
