/**
 * /district — every sitting member for one prefecture / 小選挙区, in both houses, with their position on a 論点
 * and the 質問と答弁の評価 summary. Top-level route (not under app/app/), so the dashboard loading overlay does not apply.
 * The server reads the three shared sources and passes only the selected members' numbers to the client.
 */
import type { Metadata } from "next";
import { Heading } from "@/app/components/shared/Card";
import { PageShell } from "@/app/components/shared/PageShell";
import { DistrictExplorer } from "@/app/components/features/district/DistrictExplorer";
import { getIdeologyData, getParliamentMemberData, getSpeechQualityAggregate } from "@/app/lib/server/dataFetcher";
import { buildDistrictView, emptyView, type DistrictView } from "@/app/lib/districtView";
import { baseOpenGraph } from "@/app/lib/metadata";

/** Same as /app. Must be a numeric literal for Next.js segment config. */
export const revalidate = 600;

const TITLE = "選挙区から議員を探す | KOKKAI DOC";
const DESCRIPTION = "都道府県と小選挙区を選ぶと、その地域選出の衆議院・参議院の現職議員と、論点ごとの立場、国会での質問の評価を一覧できます。";

type DistrictSearchParams = Promise<{ pref?: string | string[]; ku?: string | string[] }>;

const BASE_METADATA: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/district" },
  openGraph: { ...baseOpenGraph, title: TITLE, description: DESCRIPTION, url: "/district" },
};

function first(v: string | string[] | undefined): string | null {
  const s = Array.isArray(v) ? v[0] : v;
  return s && s.trim() ? s : null;
}

/** Bare /district stays indexable; ?pref / ?ku pages are noindex (follow) so crawlers don't walk every combination. */
export async function generateMetadata({ searchParams }: { searchParams: DistrictSearchParams }): Promise<Metadata> {
  const params = await searchParams;
  if (!first(params.pref) && !first(params.ku)) return BASE_METADATA;
  return { ...BASE_METADATA, robots: { index: false, follow: true } };
}

async function loadView(query: DistrictView["query"]): Promise<DistrictView> {
  if (!query.pref && !query.ku) return emptyView(query);
  let members;
  try {
    members = await getParliamentMemberData();
  } catch {
    return emptyView(query, "error");
  }
  const [ideology, aggregate] = await Promise.all([getIdeologyData().catch(() => null), getSpeechQualityAggregate()]);
  return buildDistrictView(query, members, ideology, aggregate);
}

export default async function DistrictPage({ searchParams }: { searchParams: DistrictSearchParams }) {
  const params = await searchParams;
  const view = await loadView({ pref: first(params.pref), ku: first(params.ku) });

  return (
    <PageShell>
      <Heading level={1}>選挙区から議員を探す</Heading>
      <p className="mt-2 mb-6 max-w-2xl text-body-md text-ink-muted">
        都道府県と小選挙区を選ぶと、その地域から選ばれた衆議院と参議院の現職議員が表示されます。
      </p>
      <DistrictExplorer view={view} />
    </PageShell>
  );
}
