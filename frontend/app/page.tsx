/**
 * Landing page at `/` (specs/landing-page). Static (ISR) UI plus bundled sample data; the one backend read is
 * the compact member-search index for the hero search (mobile-guidance §1, Ken Q1): names for everyone, house /
 * party / district for sitting members only. No ideology, quality or GeoJSON here. The dashboard is at `/app`.
 */

import type { Metadata } from "next";
import { TrackOnMount } from "@/app/components/analytics/TrackOnMount";
import { FeatureTour } from "@/app/components/landing/FeatureTour";
import { HomeHero } from "@/app/components/landing/HomeHero";
import { LandingFooter } from "@/app/components/landing/LandingFooter";
import { LandingHeader } from "@/app/components/landing/LandingHeader";
import { MethodSection } from "@/app/components/landing/MethodSection";
import { SupportSection } from "@/app/components/landing/SupportSection";
import { PageShell } from "@/app/components/shared/PageShell";
import { SITE_URL, baseOpenGraph } from "@/app/lib/metadata";
import { getAllParliamentMemberTable, getParliamentMemberData } from "@/app/lib/server/dataFetcher";
import { buildHomeIndex, encodeIndex, type HomeIndex } from "@/app/lib/memberSearch";

/** Same as /app. Must be a numeric literal for Next.js segment config. */
export const revalidate = 600;

/** Never throws: a failed read becomes the search's 「検索データを読み込めませんでした」 state. */
async function loadHomeIndex(): Promise<HomeIndex> {
  try {
    const [table, members] = await Promise.all([getAllParliamentMemberTable(), getParliamentMemberData().catch(() => null)]);
    return { ok: true, tsv: encodeIndex(buildHomeIndex(table, members)) };
  } catch (error) {
    console.error("[home] member search index failed:", error);
    return { ok: false };
  }
}

export const metadata: Metadata = {
  title: "KOKKAI DOC ｜ その議員、国会で何してる？",
  description: "日本の政治を調べやすく、わかりやすく、身近に。AIをフル活用した国会発言分析プラットフォーム。",
  alternates: { canonical: "/" },
  openGraph: {
    ...baseOpenGraph,
    title: "KOKKAI DOC ｜ その議員、国会で何してる？",
    description: "国会の会議録をAIで読み解いて、議員ごとの発言・やり取り・立場を見られるサイトです。",
    url: "/",
    images: [{ url: `${SITE_URL}/og-image.png`, width: 1200, height: 630, alt: "KOKKAI DOC ｜ その議員、国会で何してる？" }],
  },
  twitter: { card: "summary_large_image", site: "@kokkaidoc" },
};

export default function LandingPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${SITE_URL}/#organization`,
        name: "KOKKAI DOC",
        url: `${SITE_URL}/`,
        logo: {
          "@type": "ImageObject",
          url: `${SITE_URL}/apple-touch-icon.png`,
          width: 180,
          height: 180,
        },
        sameAs: [
          "https://x.com/kokkaidoc",
          "https://www.youtube.com/@kokkaidoc_no_naka",
        ],
      },
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        url: `${SITE_URL}/`,
        name: "KOKKAI DOC",
        description: "日本の政治を調べやすく、わかりやすく、身近に。AIをフル活用した国会発言分析プラットフォーム。",
        publisher: { "@id": `${SITE_URL}/#organization` },
        inLanguage: "ja-JP",
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <PageShell header={<LandingHeader />} footer={<LandingFooter />} contained={false}>
        <TrackOnMount event="LandingView" />
        <HomeHero indexPromise={loadHomeIndex()} />
        <FeatureTour />
        <MethodSection />
        <SupportSection />
      </PageShell>
    </>
  );
}
