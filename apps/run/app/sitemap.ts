import type { MetadataRoute } from "next";

// Run is one page; the race details on it come from RunSignUp.
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: "https://lakeplacidmarathon.com/", changeFrequency: "weekly", priority: 1 }];
}
