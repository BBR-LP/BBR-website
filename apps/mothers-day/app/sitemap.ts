import type { MetadataRoute } from "next";

// The 10K is one page; the race details on it come from RunSignUp.
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: "https://mothersdayrunlp.com/", changeFrequency: "weekly", priority: 1 }];
}
