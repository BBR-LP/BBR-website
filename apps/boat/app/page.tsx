import { SitePage, siteMetadata } from "@bbr/ui";
import { getBoatContent } from "../boat-content";

// Indexable: this app is the live site at www.mlboatrental.com.
export async function generateMetadata() {
  return siteMetadata("boat", await getBoatContent(), { indexable: true });
}

export default async function Home() {
  return <SitePage slug="boat" content={await getBoatContent()} />;
}
