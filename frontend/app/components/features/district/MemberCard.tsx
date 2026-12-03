"use client";

/**
 * One sitting member on /district: name, party and seat, their position on the chosen 論点
 * (the same bar as the 立場 tab) and the 質問と答弁の評価 summary DetailPane shows. Same layout for every party.
 */
import { Badge } from "@/app/components/shared/Badge";
import { ButtonLink } from "@/app/components/shared/Button";
import { Card, Heading } from "@/app/components/shared/Card";
import { PositionBar } from "@/app/components/features/PersonStancePanel";
import { ContributionBar } from "@/app/components/visualizations/SpeechQualityBarList";
import { canonicalParty, partyCss } from "@/app/lib/config/parties";
import { pct, rate } from "@/app/lib/quality";
import type { SubTopicPosition } from "@/app/lib/stances";
import type { CompactPosition, DistrictMember, DistrictQuality, DistrictSubTopic } from "@/app/lib/districtView";

const SIDES = [null, "pro", "con", "neutral"] as const;

/** Rebuild the 立場 tab's position from the compact numbers the server sent. */
export function expandPosition(meta: DistrictSubTopic, c: CompactPosition): SubTopicPosition {
  return {
    subTopic: meta.key,
    label: meta.label,
    pro: meta.pro,
    con: meta.con,
    percentile: c[0],
    cut: meta.cut,
    bar: c[1],
    band: meta.band,
    sideShare: c[2],
    side: SIDES[c[3]],
    n: meta.n,
  };
}

/** Mirrors DetailPane's 質問と答弁の評価 row (components/features/DetailPane.tsx). */
function QualitySummary({ q }: { q: DistrictQuality }) {
  return (
    <div>
      <p className="mb-2 text-data text-ink-muted">
        {q.qn ? `質問${q.qn.toLocaleString()}件` : ""}
        {q.qn && q.an ? "・" : ""}
        {q.an ? `答弁${q.an.toLocaleString()}件` : ""}
      </p>
      {q.qn > 0 && q.qn >= q.an ? (
        <>
          <ContributionBar counts={q.contribution} className="h-2.5" />
          <p className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-caption text-ink-muted">
            <span className="flex items-center gap-1">
              <span aria-hidden className="inline-block size-2 rounded-full bg-success" />
              成果あり {pct(rate(q.contribution?.substantive, q.qn))}
            </span>
            <span className="flex items-center gap-1">
              <span aria-hidden className="inline-block size-2 rounded-full bg-warning" />
              限定的 {pct(rate(q.contribution?.limited, q.qn))}
            </span>
            <span className="flex items-center gap-1">
              <span aria-hidden className="inline-block size-2 rounded-full bg-error" />
              成果なし {pct(rate(q.contribution?.none, q.qn))}
            </span>
            <span>問題点の指摘 {pct(rate(q.flaggedAny, q.qn))}</span>
          </p>
        </>
      ) : q.an > 0 ? (
        <p className="flex flex-wrap gap-x-3 gap-y-1 text-caption text-ink-muted">
          <span>答弁者として</span>
          <span>答弁のはぐらかし {pct(rate(q.evasive, q.an), 1)}</span>
          <span>新事実が出た答弁 {pct(rate(q.newInformation, q.an), 1)}</span>
          <span>具体的な約束 {pct(rate(q.commitment, q.an), 1)}</span>
        </p>
      ) : null}
    </div>
  );
}

export function MemberCard({ member, subTopic }: { member: DistrictMember; subTopic: DistrictSubTopic | null }) {
  const compact = subTopic ? member.pos[subTopic.key] : undefined;
  const party = member.party ? canonicalParty(member.party) : "";
  return (
    <Card className="h-full" contentClassName="flex h-full flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <Heading level={3} size="title-md">
            {member.name}
          </Heading>
          {member.yomi ? <p className="truncate text-caption text-ink-muted">{member.yomi}</p> : null}
        </div>
        {party ? (
          <Badge className="shrink-0" dot={partyCss(member.party)}>
            {party}
          </Badge>
        ) : null}
      </div>
      <p className="text-body-sm text-ink">{member.seat}</p>

      <section className="border-t border-line-subtle pt-2">
        <Heading level={4}>立場（AI推定）</Heading>
        {subTopic && compact ? (
          <PositionBar pos={expandPosition(subTopic, compact)} />
        ) : (
          <p className="py-2 text-body-sm text-ink-muted">この論点の発言データはありません</p>
        )}
      </section>

      <section className="border-t border-line-subtle pt-2">
        <Heading level={4} className="mb-1">
          質問と答弁の評価（AI判定）
        </Heading>
        {member.quality ? <QualitySummary q={member.quality} /> : <p className="text-body-sm text-ink-muted">評価データなし</p>}
      </section>

      <div className="mt-auto pt-1">
        <ButtonLink href={`/app?person_id=${member.id}`} variant="ghost" size="sm" aria-label={`${member.name}の詳細をダッシュボードで見る`}>
          ダッシュボードで詳しく見る
        </ButtonLink>
      </div>
    </Card>
  );
}
