/**
 * Parliament Explorer Page (Server Component) — served at /app (specs/landing-page §4).
 * Fetches initial data on the server and passes it to the client component.
 * Nothing here awaits the data: each source goes to the client as a promise and every card resolves its own
 * behind a panel-shaped skeleton (mobile-guidance §4). app/app/loading.tsx covers the moment before this shell.
 * The landing page at / links here; old root links (?person_id, ?open, ?code&state, ?tour) are redirected in next.config.ts.
 */

import type { Metadata } from "next";
import { ParliamentExplorerClient } from "@/app/components/ParliamentExplorerClient";
import { getVotingDistrictGeoJsonData, getParliamentMemberData, getIdeologyData, getAllParliamentMemberTable, getSpeechQualityAggregate } from "@/app/lib/server/dataFetcher";
import { baseOpenGraph } from "@/app/lib/metadata";

/**
 * ISR: home page revalidates every 10 minutes (server `fetch` in dataFetcher uses the same default).
 * Must be a numeric literal — Next.js does not allow imported constants for segment config.
 */
export const revalidate = 600;

export const metadata: Metadata = {
  title: "国会ダッシュボード | KOKKAI DOC",
  description: "議員ごとの発言データ、政治的立場の分析、国会での質疑応答の質的評価を視覚化。AIで読み解く国会の全記録。",
  robots: { index: true, follow: true },
  alternates: { canonical: "/app" },
  openGraph: {
    ...baseOpenGraph,
    title: "国会ダッシュボード | KOKKAI DOC",
    description: "議員ごとの発言データ、政治的立場の分析、国会での質疑応答の質的評価を視覚化。AIで読み解く国会の全記録。",
    url: "/app",
  },
};

/**
 * Main page component (Server Component)
 * Fetches data on the server before rendering
 */
export default async function ParliamentExplorerPage({
  searchParams,
}: {
  searchParams: Promise<{ person_id?: string; q?: string | string[] }>;
}) {
  // Await searchParams (Next.js 15+ requires this)
  const params = await searchParams;
  
  // Start every fetch in parallel; none is awaited, so the shell (header, card headers, skeletons) streams first.
  // A rejected promise surfaces as that panel's inline error, not as the page error boundary.
  const parliamentMemberData = getParliamentMemberData();
  const allParliamentMemberTable = getAllParliamentMemberTable();
  const votingDistrictGeoJsonData = getVotingDistrictGeoJsonData();
  const ideologyData = getIdeologyData();
  const qualityAggregate = getSpeechQualityAggregate();
  for (const p of [parliamentMemberData, allParliamentMemberTable, ideologyData]) p.catch(() => {});

  // Get selectedId from URL search params (for shareable links)
  const selectedPersonId = params.person_id || null;
  // `?q=` pre-fills the member search (the home search's 「すべての議員…」 links, Ken Q3)
  const initialQuery = (Array.isArray(params.q) ? params.q[0] : params.q)?.slice(0, 100) ?? "";

  return (
    <ParliamentExplorerClient
      allParliamentMemberTable={allParliamentMemberTable}
      parliamentMemberData={parliamentMemberData}
      votingDistrictGeoJsonData={votingDistrictGeoJsonData}
      ideologyData={ideologyData}
      initialSelectedPersonId={selectedPersonId}
      initialQuery={initialQuery}
      qualityAggregate={qualityAggregate}
    />
  );
}
