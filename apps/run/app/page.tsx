import { SitePage, siteMetadata } from "@bbr/ui";
import { getRunContent } from "../run-content";

// Indexable: this app is the live site at lakeplacidmarathon.com.
export async function generateMetadata() {
  return siteMetadata("run", await getRunContent(), { indexable: true });
}

export default async function Home() {
  return <SitePage slug="run" content={await getRunContent()} />;
}
