"use client";

/**
 * /district: pick a prefecture, then a 小選挙区, and see every sitting member for that area in both houses.
 * Prefecture and 小選挙区 live in the URL (?pref=, ?ku=) so the server picks the members; the 論点 is local state.
 */
import { useId, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/app/components/shared/Button";
import { CardHeader } from "@/app/components/shared/Card";
import { Field, Select } from "@/app/components/shared/inputs";
import { Empty, ErrorState, Spinner } from "@/app/components/shared/states";
import { PREFECTURES } from "@/app/lib/district";
import type { DistrictSection, DistrictSubTopic, DistrictView } from "@/app/lib/districtView";
import { MemberCard } from "./MemberCard";

function districtHref(pref: string | null, ku: string | null): string {
  const p = new URLSearchParams();
  if (pref) p.set("pref", pref);
  if (ku) p.set("ku", ku);
  const qs = p.toString();
  return qs ? `/district?${qs}` : "/district";
}

function Section({
  section,
  subTopic,
  empty,
}: {
  section: DistrictSection;
  subTopic: DistrictSubTopic | null;
  empty?: string;
}) {
  return (
    <section className="space-y-3">
      <CardHeader title={section.title} subtitle={`${section.members.length.toLocaleString()}人`} />
      {section.members.length ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {section.members.map((m) => (
            <MemberCard key={m.id} member={m} subTopic={subTopic} />
          ))}
        </div>
      ) : (
        <Empty message={empty ?? "この区分の現職議員は見つかりませんでした。"} />
      )}
    </section>
  );
}

export function DistrictExplorer({ view }: { view: DistrictView }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [nationalOpen, setNationalOpen] = useState(false);
  // null until the reader picks one, so a new area opens on its own best-covered 論点
  const [subKey, setSubKey] = useState<string | null>(null);
  const ids = { pref: useId(), ku: useId(), sub: useId() };

  const subTopic = useMemo(
    () =>
      view.subTopics.find((s) => s.key === (subKey ?? view.defaultSubTopic)) ?? view.subTopics[0] ?? null,
    [view.subTopics, view.defaultSubTopic, subKey],
  );
  const topicGroups = useMemo(() => {
    const groups: { topicJp: string; items: DistrictSubTopic[] }[] = [];
    for (const s of view.subTopics) {
      const last = groups[groups.length - 1];
      if (last && last.topicJp === s.topicJp) last.items.push(s);
      else groups.push({ topicJp: s.topicJp, items: [s] });
    }
    return groups;
  }, [view.subTopics]);

  const go = (pref: string | null, ku: string | null) =>
    startTransition(() => router.replace(districtHref(pref, ku), { scroll: false }));

  const showMembers = view.status === "ok";

  return (
    <div className="space-y-8 pb-12">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Field label="都道府県" htmlFor={ids.pref}>
          <Select id={ids.pref} value={view.pref ?? ""} onChange={(e) => go(e.target.value || null, null)} disabled={pending}>
            <option value="">都道府県を選ぶ</option>
            {PREFECTURES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="小選挙区（衆議院）" htmlFor={ids.ku}>
          <Select
            id={ids.ku}
            value={view.ku ?? ""}
            onChange={(e) => go(view.pref, e.target.value || null)}
            disabled={pending || !view.pref || !view.kuOptions.length}
          >
            <option value="">{view.pref ? "小選挙区を選ぶ" : "先に都道府県を選んでください"}</option>
            {view.kuOptions.map((k) => (
              <option key={k} value={k}>
                {k}区
              </option>
            ))}
          </Select>
        </Field>
        <Field label="論点（立場の表示）" htmlFor={ids.sub}>
          <Select
            id={ids.sub}
            value={subTopic?.key ?? ""}
            onChange={(e) => setSubKey(e.target.value)}
            disabled={!showMembers || !view.subTopics.length}
          >
            {view.subTopics.length ? (
              topicGroups.map((g) => (
                <optgroup key={g.topicJp} label={g.topicJp}>
                  {g.items.map((s) => (
                    <option key={s.key} value={s.key}>
                      {s.label}
                    </option>
                  ))}
                </optgroup>
              ))
            ) : (
              <option value="">論点データなし</option>
            )}
          </Select>
        </Field>
      </div>

      <p aria-live="polite" className="flex min-h-5 items-center gap-2 text-body-sm text-ink-muted">
        {pending ? (
          <>
            <Spinner />
            読み込み中…
          </>
        ) : null}
      </p>

      {view.status === "none" && (
        <Empty message="都道府県を選ぶと、その地域選出の衆議院・参議院の現職議員が表示されます。" />
      )}
      {view.status === "badPref" && (
        <Empty message={`「${view.query.pref ?? ""}」に当たる都道府県が見つかりません。上の一覧から選んでください。`} />
      )}
      {view.status === "badKu" && (
        <Empty message={`「${view.query.ku ?? ""}」に当たる小選挙区が見つかりません。上の一覧から選んでください。`} />
      )}
      {view.status === "error" && (
        <ErrorState message="議員の一覧を読み込めませんでした。時間をおいてもう一度開いてください。" onRetry={() => router.refresh()} />
      )}

      {showMembers && (
        <div className="space-y-10" aria-busy={pending || undefined}>
          {view.ideologyMissing && <p className="text-body-sm text-ink-muted">立場のデータを読み込めなかったため、立場は表示していません。</p>}
          {view.qualityMissing && <p className="text-body-sm text-ink-muted">評価のデータを読み込めなかったため、評価は表示していません。</p>}

          {view.smd ? (
            <Section section={view.smd} subTopic={subTopic} />
          ) : (
            <section className="space-y-3">
              <CardHeader title="衆議院 小選挙区" />
              <Empty message="小選挙区を選ぶと、その区選出の衆議院議員が表示されます。" />
            </section>
          )}
          {view.block && <Section section={view.block} subTopic={subTopic} />}
          {view.sangiin && <Section section={view.sangiin} subTopic={subTopic} />}
          {view.national && (
            <section className="space-y-3">
              <CardHeader
                title={view.national.title}
                subtitle={`${view.national.members.length.toLocaleString()}人・全国から選ばれた議員です`}
                action={
                  <Button size="sm" aria-expanded={nationalOpen} onClick={() => setNationalOpen((o) => !o)}>
                    {nationalOpen ? "折りたたむ" : "表示する"}
                  </Button>
                }
              />
              {nationalOpen ? (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {view.national.members.map((m) => (
                    <MemberCard key={m.id} member={m} subTopic={subTopic} />
                  ))}
                </div>
              ) : null}
            </section>
          )}

          <p className="text-caption text-ink-muted">
            立場は、同じ論点に触れた議員の中での位置をAIが発言から推定したものです。評価は国会でのやり取りをAIが判定したものです。詳しくは各議員のダッシュボードで確認できます。
          </p>
        </div>
      )}
    </div>
  );
}
