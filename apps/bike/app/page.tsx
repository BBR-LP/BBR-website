import { SitePage, siteMetadata } from "@bbr/ui";
import { getBikeContent } from "../bike-content";

// Indexable: this app is the live site at bikelakeplacid.com.
export async function generateMetadata() {
  return siteMetadata("bike", await getBikeContent(), { indexable: true });
}

export default async function Home() {
  return <SitePage slug="bike" content={await getBikeContent()} />;
}
