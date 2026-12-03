/**
 * /members/{person_id}: one server-rendered page per current Diet member, for search engines and sharing.
 * Shows profile, sourced AI summaries and recent meetings. No scores: no stance bars or positions, no quality
 * figures. Every summary links its source minutes and credits the NDL. Indexing sits behind
 * MEMBER_PAGES_INDEXABLE (lib/memberPages.ts), off until Legal has reviewed the summaries.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "@/app/components/shared/Badge";
import { buttonClass } from "@/app/components/shared/Button";
import { Card, CardHeader, Heading } from "@/app/components/shared/Card";
import { PageShell } from "@/app/components/shared/PageShell";
import { SiteFooter } from "@/app/components/shared/SiteFooter";
import { baseOpenGraph } from "@/app/lib/metadata";
import { memberIntroCopy } from "@/app/lib/memberPageCopy";
import {
  NDL_CREDIT,
  MEMBER_PAGE_CONTACT_EMAIL,
  MEMBER_PAGE_DISCLAIMER_AFTER_EMAIL,
  MEMBER_PAGE_DISCLAIMER_BEFORE_EMAIL,
  MEMBER_PAGE_TOP_NOTICE,
  NDL_FRESHNESS,
  VISIBLE_SOURCE_LINKS,
  buildMemberJsonLd,
  formatDateJa,
  houseName,
  memberDescription,
  memberIntro,
  memberPath,
  memberTitle,
  ndlMeetingUrl,
  ndlSpeechUrl,
  parseMemberId,
  recentActivities,
  shouldIndex,
  sourcedSummaries,
  type Activity,
  type MemberProfile,
  type SourceLink,
  type SourcedSummary,
} from "@/app/lib/memberPages";
import { getMember, getPersonExchanges, getPersonStances } from "@/app/lib/server/memberPageData";
import { modelDisplayName, parseSummary } from "@/app/lib/stances";

/** ISR: rendered on first request, refreshed hourly. Must be a numeric literal for Next.js segment config. */
export const revalidate = 3600;

/** Nothing at build time; every member page is generated on demand and then cached. */
export const generateStaticParams = async (): Promise<{ personId: string }[]> => [];

type Params = { params: Promise<{ personId: string }> };

interface MemberPageData {
  member: MemberProfile;
  summaries: SourcedSummary[];
  activities: Activity[];
  /** "2026-11-11", the date the summaries were built from the minutes */
  dataDate: string | null;
}

/** 404 for a malformed id or a non-member; any backend failure throws so ISR keeps the last good page. */
async function load(raw: string): Promise<MemberPageData> {
  const personId = parseMemberId(raw);
  if (!personId) notFound();
  const member = await getMember(personId);
  if (!member) notFound();
  const [stances, exchanges] = await Promise.all([getPersonStances(personId), getPersonExchanges(personId)]);
  return {
    member,
    summaries: sourcedSummaries(personId, stances.topics),
    activities: recentActivities(exchanges),
    dataDate: stances.generated_at ? stances.generated_at.slice(0, 10) : null,
  };
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { personId } = await params;
  const { member, summaries, activities } = await load(personId);
  const title = memberTitle(member);
  const description = memberDescription(member);
  const path = memberPath(member.personId);
  const index = shouldIndex(summaries.length, activities.length);
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: path },
    robots: index ? { index: true, follow: true } : { index: false, follow: false },
    openGraph: { ...baseOpenGraph, type: "profile", title, description, url: path },
    twitter: { card: "summary_large_image", site: "@kokkaidoc" },
  };
}

const LINK = "rounded-sm text-link underline underline-offset-2 hover:text-on-primary-soft";

function SourceItem({ s }: { s: SourceLink }) {
  return (
    <li>
      <a href={s.url} target="_blank" rel="noreferrer" className={LINK}>
        {s.date ? formatDateJa(s.date) : s.speechId}の発言
      </a>
    </li>
  );
}

function CreditLine({ dataDate }: { dataDate: string | null }) {
  return (
    <p className="mt-3 text-caption text-ink-muted" data-credit>
      {NDL_CREDIT}（
      <a href="https://kokkai.ndl.go.jp/" target="_blank" rel="noreferrer" className={LINK}>
        kokkai.ndl.go.jp
      </a>
      ）。{NDL_FRESHNESS}
      {dataDate ? `（取得日：${formatDateJa(dataDate)}）` : ""}。
    </p>
  );
}

function SummaryCard({ s, dataDate }: { s: SourcedSummary; dataDate: string | null }) {
  const items = parseSummary(s.text);
  const visible = s.sources.slice(0, VISIBLE_SOURCE_LINKS);
  const rest = s.sources.slice(VISIBLE_SOURCE_LINKS);
  return (
    <Card data-summary>
      <CardHeader level={3} title={s.topic} subtitle={`AI要約（${modelDisplayName(s.model)}）`} />
      <div className="space-y-2 text-body-md text-ink">
        {items.map((it, i) =>
          it.kind === "point" ? (
            <div key={i}>
              <p className="font-semibold text-ink-strong">{it.head}</p>
              {it.body.map((b, j) => (
                <p key={j} className="pl-3 text-ink-muted">
                  {b}
                </p>
              ))}
            </div>
          ) : (
            <p key={i}>{it.head}</p>
          ),
        )}
      </div>
      <div className="mt-4 border-t border-line-subtle pt-3">
        <p className="text-label-md text-ink-strong">もとになった発言（国会会議録）</p>
        <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-body-sm">
          {visible.map((src) => (
            <SourceItem key={src.speechId} s={src} />
          ))}
        </ul>
        {rest.length > 0 && (
          <details className="mt-2 text-body-sm">
            <summary className="cursor-pointer text-ink-muted hover:text-ink-strong">ほかの発言 {rest.length}件</summary>
            <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
              {rest.map((src) => (
                <SourceItem key={src.speechId} s={src} />
              ))}
            </ul>
          </details>
        )}
        <CreditLine dataDate={dataDate} />
      </div>
    </Card>
  );
}

export default async function MemberPage({ params }: Params) {
  const { personId } = await params;
  const { member, summaries, activities, dataDate } = await load(personId);
  const intro = memberIntroCopy(member.personId, memberIntro(member));

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: buildMemberJsonLd(member) }} />
      <PageShell
        footer={
          <SiteFooter
            note={
              <>
                {NDL_CREDIT}。{NDL_FRESHNESS}
                {dataDate ? `（取得日：${formatDateJa(dataDate)}）` : ""}。
                <span data-disclaimer>
                  {MEMBER_PAGE_DISCLAIMER_BEFORE_EMAIL}
                  <a href={`mailto:${MEMBER_PAGE_CONTACT_EMAIL}`} className={LINK}>
                    {MEMBER_PAGE_CONTACT_EMAIL}
                  </a>
                  {MEMBER_PAGE_DISCLAIMER_AFTER_EMAIL}
                </span>
              </>
            }
          />
        }
      >
        <nav aria-label="パンくずリスト" className="mb-4 text-caption text-ink-muted">
          <Link href="/" className={LINK}>
            KOKKAI DOC
          </Link>
          <span aria-hidden className="mx-2">
            ›
          </span>
          <span>{member.name}</span>
        </nav>

        <header className="max-w-3xl">
          <Heading level={1} className="break-words">
            {member.name}
          </Heading>
          {member.yomi && <p className="mt-1 text-body-md text-ink-muted">{member.yomi}</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            <Badge label="院">{houseName(member.house)}</Badge>
            {member.district && <Badge label="選挙区">{member.district}</Badge>}
            {member.kaiha && <Badge label="会派">{member.kaiha}</Badge>}
            {member.terms && <Badge>{member.terms}</Badge>}
          </div>
          <p className="mt-2 text-caption text-ink-muted" data-top-notice>
            {MEMBER_PAGE_TOP_NOTICE}
          </p>
          <p className="mt-4 text-body-md text-ink">{intro}</p>
          <div className="mt-4">
            <Link href={`/app?person_id=${member.personId}`} prefetch={false} className={buttonClass("primary", "md")}>
              ダッシュボードで詳しく見る
            </Link>
          </div>
        </header>

        <section aria-labelledby="summaries" className="mt-10">
          <Heading level={2} id="summaries">
            論点ごとの発言の要約
          </Heading>
          <p className="mt-1 mb-4 max-w-3xl text-body-sm text-ink-muted">
            国会での発言をもとにAIが作成した要約です。誤りを含むことがあるため、各要約の下のリンクから議事録をご確認ください。
          </p>
          {summaries.length ? (
            <div className="grid gap-4 lg:grid-cols-2">
              {summaries.map((s) => (
                <SummaryCard key={s.topic} s={s} dataDate={dataDate} />
              ))}
            </div>
          ) : (
            <p className="text-body-md text-ink-muted">この議員の要約はまだありません。</p>
          )}
        </section>

        <section aria-labelledby="activity" className="mt-10">
          <Heading level={2} id="activity">
            最近の委員会での質疑
          </Heading>
          {activities.length ? (
            <ul className="mt-3 divide-y divide-line-subtle rounded-2xl border border-line-subtle bg-surface">
              {activities.map((a) => {
                const speech = ndlSpeechUrl(a.startSpeechId);
                return (
                  <li key={a.issueId} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-4 py-3 text-body-md">
                    <time dateTime={a.date} className="text-ink-muted">
                      {formatDateJa(a.date)}
                    </time>
                    <span className="min-w-0 flex-1 text-ink-strong">{a.meeting ?? "会議"}</span>
                    <span className="flex gap-3 text-body-sm">
                      {speech && (
                        <a href={speech} target="_blank" rel="noreferrer" className={LINK}>
                          発言
                        </a>
                      )}
                      <a href={ndlMeetingUrl(a.issueId)} target="_blank" rel="noreferrer" className={LINK}>
                        会議録
                      </a>
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-3 text-body-md text-ink-muted">最近の質疑の記録はまだありません。</p>
          )}
          {activities.length > 0 && <CreditLine dataDate={dataDate} />}
        </section>
      </PageShell>
    </>
  );
}
