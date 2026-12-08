import type { MetadataRoute } from "next";

// Bike is one page.
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: "https://bikelakeplacid.com/", changeFrequency: "weekly", priority: 1 }];
}
