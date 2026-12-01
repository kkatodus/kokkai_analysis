/**
 * Landing page at `/` (specs/landing-page). Static: pure UI plus bundled sample data, no backend fetch.
 * The dashboard it introduces lives at `/app`.
 */

import type { Metadata } from "next";
import { TrackOnMount } from "@/app/components/analytics/TrackOnMount";
import { FeatureTour } from "@/app/components/landing/FeatureTour";
import { LandingFooter } from "@/app/components/landing/LandingFooter";
import { LandingHeader } from "@/app/components/landing/LandingHeader";
import { MethodSection } from "@/app/components/landing/MethodSection";
import { SupportSection } from "@/app/components/landing/SupportSection";
import { PageShell } from "@/app/components/shared/PageShell";

export const metadata: Metadata = {
  title: "KOKKAI DOC ｜ その議員、国会で何してる？",
  description: "日本の政治を調べやすく、わかりやすく、身近に。AIをフル活用した国会発言分析プラットフォーム。",
  alternates: { canonical: "/" },
  openGraph: {
    title: "KOKKAI DOC ｜ その議員、国会で何してる？",
    description: "国会の会議録をAIで読み解いて、議員ごとの発言・やり取り・立場を見られるサイトです。",
    url: "/",
    siteName: "KOKKAI DOC",
    locale: "ja_JP",
    type: "website",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "KOKKAI DOC ｜ その議員、国会で何してる？" }],
  },
  twitter: { card: "summary_large_image", site: "@kokkaidoc" },
};

export default function LandingPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": "https://www.kokkaidoc.com/#organization",
        name: "KOKKAI DOC",
        url: "https://www.kokkaidoc.com/",
        logo: {
          "@type": "ImageObject",
          url: "https://www.kokkaidoc.com/og-image.png",
          width: 1200,
          height: 630,
        },
        sameAs: [
          "https://x.com/kokkaidoc",
          "https://www.youtube.com/@kokkaidoc_no_naka",
        ],
      },
      {
        "@type": "WebSite",
        "@id": "https://www.kokkaidoc.com/#website",
        url: "https://www.kokkaidoc.com/",
        name: "KOKKAI DOC",
        description: "日本の政治を調べやすく、わかりやすく、身近に。AIをフル活用した国会発言分析プラットフォーム。",
        publisher: { "@id": "https://www.kokkaidoc.com/#organization" },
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
        <FeatureTour />
        <MethodSection />
        <SupportSection />
      </PageShell>
    </>
  );
}
