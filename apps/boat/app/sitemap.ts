import type { MetadataRoute } from "next";

// Boat is one page for now; add a line here when it gets a page per kind of boat.
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: "https://www.mlboatrental.com/", changeFrequency: "weekly", priority: 1 }];
}
