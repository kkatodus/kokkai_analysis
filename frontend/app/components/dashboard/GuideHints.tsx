"use client";

/**
 * First-visit hints on /app (mobile-guidance §5): one at a time, in the order 検索 → 立場 → 評価, each shown
 * once per browser (localStorage key set to "1" when closed). Independent of the guided tour, which stays on
 * the 使い方 button; kokkai_doc_tutorial_seen is not read or written here.
 *
 * The bubble sits inside its card, over the bottom of the panel (absolute), so the grid never moves.
 * Not sticky, not a dialog; z below the tour.
 */

import { useCallback, useEffect, useState } from "react";
import { IoClose } from "react-icons/io5";
import { track } from "@/app/components/landing/track";

export type HintId = "search" | "ideology" | "quality";
export type HintDismissMethod = "button" | "esc" | "use";

export const HINTS: { id: HintId; key: string; text: string }[] = [
  {
    id: "search",
    key: "kd_hint_search_v1",
    text: "議員の名前は、漢字でもかなでも探せます。いまの議員も、以前の議員も見つかります。候補を選ぶと、詳細が開きます。",
  },
  {
    id: "ideology",
    key: "kd_hint_ideology_v1",
    text: "国会での発言から、論点ごとの立場を推定した図です。点を選ぶと、その議員の詳細が開きます。投票や公約は含めていません。",
  },
  {
    id: "quality",
    key: "kd_hint_quality_v1",
    text: "委員会の質問と答弁を、目的・成果・問題点で AI が分類した参考情報です。数字を見る前に、カード右上の注意事項を開いて確認できます。",
  },
];

/** Keys already closed, or null when localStorage is unavailable (then no hint is ever shown). */
function readClosed(): Set<HintId> | null {
  try {
    const ls = window.localStorage;
    const probe = "kd_hint_probe";
    ls.setItem(probe, "1");
    ls.removeItem(probe);
    return new Set(HINTS.filter((h) => ls.getItem(h.key) !== null).map((h) => h.id));
  } catch {
    return null;
  }
}

/**
 * The hint to show now. `blocked`: tour active or planned, a person/issue pane, ?open= or a modal is open.
 * `ready`: the hint's panel has real content (not a skeleton or an error). The order is strict: a later
 * hint waits for an earlier one to be closed.
 */
export function useGuideHints({ blocked, ready }: { blocked: boolean; ready: Record<HintId, boolean> }) {
  // Read on the client's first render. Safe for hydration: no hint renders until a panel reports ready,
  // which only happens in an effect after mount.
  const [closed, setClosed] = useState<Set<HintId> | null | undefined>(() => (typeof window === "undefined" ? undefined : readClosed()));

  const next = closed ? (HINTS.find((h) => !closed.has(h.id)) ?? null) : null;
  const active = next && !blocked && ready[next.id] ? next : null;

  const dismiss = useCallback(
    (hint: HintId, method: HintDismissMethod) => {
      if (!active || active.id !== hint) return;
      try {
        window.localStorage.setItem(active.key, "1");
      } catch {}
      setClosed((prev) => new Set([...(prev ?? []), hint]));
      track("hint_dismiss", { hint, method });
    },
    [active],
  );

  // Esc closes the hint (dialogs stop their own Esc from reaching the document)
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented) dismiss(active.id, "esc");
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [active, dismiss]);

  return { active: active?.id ?? null, dismiss };
}

/**
 * `inside`: over the bottom of a tall panel (立場, 評価). `below`: hangs under a short card (検索) so it never
 * covers the search input; the wrapper around that card is `relative`.
 */
export function GuideHint({ id, onClose, placement = "inside" }: { id: HintId; onClose: () => void; placement?: "inside" | "below" }) {
  const hint = HINTS.find((h) => h.id === id);
  if (!hint) return null;
  return (
    <aside
      aria-label="ヒント"
      data-hint={id}
      className={`absolute inset-x-0 ${placement === "below" ? "top-full mt-2" : "bottom-0"} z-(--z-sticky) flex items-start gap-1 rounded-xl border border-primary-line bg-surface-raised py-1 pr-1 pl-4 shadow-2xl md:left-auto md:max-w-md`}
    >
      <p className="flex-1 py-2 text-guide-body text-ink-strong">{hint.text}</p>
      <button
        type="button"
        aria-label="閉じる"
        onClick={onClose}
        className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-surface-hover hover:text-ink-strong"
      >
        <IoClose aria-hidden className="size-5" />
      </button>
    </aside>
  );
}
