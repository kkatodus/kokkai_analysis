"use client";

/**
 * 「この位置の求め方」 for one card in the 立場 tab: how this member's position on this topic was computed, filled
 * from the card's own data (the stance file's topic entry and the member's positions from the ideology file).
 * Pipeline references: data/topic_scaling/{select,summarize,embed,project}.py, data/axis/midpoints/README.md,
 * lib/stances.ts. A missing field shows "—"; nothing here is estimated or made up.
 */
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import type { PersonStanceTopic } from "@/app/types";
import { Button } from "@/app/components/shared/Button";
import { Dialog } from "@/app/components/shared/Dialog";
import { THIN_EVIDENCE_OPINIONS, modelDisplayName, type SubTopicPosition } from "@/app/lib/stances";

function Step({ n, title, children }: { n: string; title: string; children: ReactNode }) {
  return (
    <li className="space-y-1">
      <div className="text-title-sm text-ink-strong">
        <span aria-hidden className="mr-1">
          {n}
        </span>
        {title}
      </div>
      <div className="space-y-1 text-body-sm text-ink">{children}</div>
    </li>
  );
}

const num = (v: number | null | undefined) => (v == null ? "—" : v.toLocaleString());

export function StanceMethodDialog({
  topic,
  positions,
  windowLabel,
  onClose,
  onOpenMethodology,
}: {
  topic: PersonStanceTopic;
  positions: SubTopicPosition[];
  /** the card's period label, or null when the topic has no window */
  windowLabel: string | null;
  onClose: () => void;
  onOpenMethodology?: () => void;
}) {
  const runs = topic.summaries?.length ?? 0;
  const runsLabel = runs ? String(runs) : "—";

  // The detail pane's tab track is transformed, so the dialog goes to <body> to stay fixed to the viewport.
  return createPortal(
    <Dialog
      title="この位置の求め方"
      onClose={onClose}
      footer={
        onOpenMethodology ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              onClose();
              onOpenMethodology();
            }}
          >
            図の注意事項を見る
          </Button>
        ) : undefined
      }
    >
      <div className="space-y-4">
        <p className="text-body-sm text-ink-muted">
          「{topic.topic_jp}」でのこの議員の位置は、次の手順で求めています。
        </p>
        <ol className="space-y-4">
          <Step n="①" title="発言を集める">
            <p>
              期間（{windowLabel ?? "—"}）の、このトピックの発言<span className="tabular-nums">{num(topic.n_speeches)}</span>件。
            </p>
          </Step>
          <Step n="②" title="意見を述べた文だけ残す">
            <p>
              検索語を含む文のうち、分類モデルが「意見を述べている文」と判定したもの：
              <span className="tabular-nums">{num(topic.n_opinions)}</span>件。
            </p>
            <p className="text-ink-muted">
              3件未満の議員は推定しません。{THIN_EVIDENCE_OPINIONS}件未満のときは「発言が少ない」と表示します。
            </p>
          </Step>
          <Step n="③" title="AIが要約する">
            <p>
              {topic.model ? modelDisplayName(topic.model) : "—"}が、トピック全体についての立場を
              {runsLabel}回要約しました（毎回、文の順番を入れ替えています）。氏名や役職は書かないよう指示しています。
            </p>
            <p className="text-ink-muted">「要約を見る」の文章はAIによる要約で、発言の引用ではありません。</p>
          </Step>
          <Step n="④" title="数値にして並べる">
            <p>
              {runsLabel}つの要約をそれぞれ埋め込みモデルでベクトル（数値の並び）にし、平均します。論点ごとに、AIが作った賛成・反対の模範発言も同じようにベクトルにして両端に置き、その線の上のどこに当たるかを求めます。
            </p>
            <p className="text-ink-muted">要約に論点のキーワードが出てくる場合だけ、その論点に置きます。</p>
          </Step>
          <Step n="⑤" title="バーの読み方">
            <p>
              点の位置は、その論点に置かれた全員（元職を含む）の中での順位です。中央の線より左に分かれ目より反対側の人、右に賛成側の人が並ぶように引き伸ばしています。
            </p>
            {positions.length ? (
              <ul className="space-y-1 rounded-lg bg-surface-raised p-2.5 text-caption text-ink">
                {positions.map((p) => (
                  <li key={p.subTopic} className="flex flex-wrap justify-between gap-x-2">
                    <span className="min-w-0 break-words">{p.label}</span>
                    <span className="text-ink-muted">
                      <span className="text-data text-ink">{num(p.n)}</span>人中・中央の線＝{p.side ? "賛否の分かれ目" : "中央値"}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
            <p className="text-ink-muted">
              「賛否の分かれ目」と灰色の帯（賛否が入り混じる範囲）は、一部の議員の要約をAIが賛成・反対・中立に分けた結果から決めた位置です。分かれ目が決まっていない論点では、中央の線は中央値（真ん中の人の位置）です。
            </p>
          </Step>
        </ol>
        <section className="space-y-1 rounded-lg bg-warning-soft p-3 text-body-sm text-on-warning-soft">
          <h3 className="text-title-sm">わからないこと</h3>
          <ul className="ml-4 list-disc space-y-1">
            <li>採決での投票や公約は使っていません。位置は主張の強さを表すものでもありません。</li>
            <li>この論点で意見を述べていないことは、「反対」でも「中立」でもなく「不明」です。</li>
            <li>要約や埋め込みのモデルを替えると、位置は動きます。</li>
          </ul>
        </section>
      </div>
    </Dialog>,
    document.body,
  );
}
