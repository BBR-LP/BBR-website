import type { MetadataRoute } from "next";

// The race page (its details come from RunSignUp) and the results page.
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: "https://lakeplacidmarathon.com/", changeFrequency: "weekly", priority: 1 }, { url: "https://lakeplacidmarathon.com/results", changeFrequency: "yearly", priority: 0.7 }];
}
