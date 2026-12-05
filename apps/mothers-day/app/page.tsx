import { SitePage, siteMetadata } from "@bbr/ui";
import { getMothersDayContent } from "../mothers-day-content";

// Indexable: this app is the live site at mothersdayrunlp.com.
export async function generateMetadata() {
  return siteMetadata("mothers-day", await getMothersDayContent(), { indexable: true });
}

export default async function Home() {
  return <SitePage slug="mothers-day" content={await getMothersDayContent()} />;
}
