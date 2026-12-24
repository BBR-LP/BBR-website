import type { MetadataRoute } from "next";

// The race page (its details come from RunSignUp) and the sponsors page.
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: "https://lakeplacidmarathon.com/", changeFrequency: "weekly", priority: 1 }, { url: "https://lakeplacidmarathon.com/sponsors", changeFrequency: "monthly", priority: 0.5 }];
}
