import type { MetadataRoute } from "next";

const BASE = "https://www.kokkaidoc.com";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return [
    { url: `${BASE}/`, changeFrequency: "monthly", priority: 1, lastModified: now },
    { url: `${BASE}/app`, changeFrequency: "daily", priority: 0.9, lastModified: now },
    { url: `${BASE}/about`, changeFrequency: "monthly", priority: 0.5, lastModified: now },
    { url: `${BASE}/privacy`, changeFrequency: "yearly", priority: 0.2, lastModified: now },
    { url: `${BASE}/terms`, changeFrequency: "yearly", priority: 0.2, lastModified: now },
  ];
}
