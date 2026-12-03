import type { MetadataRoute } from "next";
import { SITE_URL } from "@/app/lib/metadata";
import { MEMBER_PAGES_INDEXABLE, buildSitemap, currentMemberIds } from "@/app/lib/memberPages";
import { getParliamentMemberData, getSpeechQualityAggregate } from "@/app/lib/server/dataFetcher";

/** Member lastmods follow the hourly member pages. */
export const revalidate = 3600;

const BASE: MetadataRoute.Sitemap = [
  { url: `${SITE_URL}/`, changeFrequency: "monthly", priority: 1 },
  { url: `${SITE_URL}/app`, changeFrequency: "daily", priority: 0.9 },
  { url: `${SITE_URL}/district`, changeFrequency: "daily", priority: 0.7 },
  { url: `${SITE_URL}/about`, changeFrequency: "monthly", priority: 0.5 },
  { url: `${SITE_URL}/privacy`, changeFrequency: "yearly", priority: 0.2 },
  { url: `${SITE_URL}/terms`, changeFrequency: "yearly", priority: 0.2 },
];

/** Switch off: the base pages only, no backend call. On: plus member pages (lib/memberPages.ts buildSitemap). */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!MEMBER_PAGES_INDEXABLE) return BASE;
  try {
    const [members, aggregate] = await Promise.all([getParliamentMemberData(), getSpeechQualityAggregate()]);
    return buildSitemap(BASE, { indexable: true, currentIds: currentMemberIds(members), persons: aggregate?.persons });
  } catch (error) {
    console.error("[sitemap] member entries skipped:", error);
    return BASE;
  }
}
