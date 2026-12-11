/**
 * Panel-shaped skeletons for /app (mobile-guidance §4): surface-hover (#1e293b) blocks with a weak pulse that
 * stops under reduced motion (.skeleton-pulse in globals.css). Each mirrors the panel it stands in for so the
 * grid does not jump when real content arrives. Server-safe: no hooks.
 */

import type { ReactNode } from "react";
import { cx } from "@/app/components/shared/cx";

export function Bone({ className }: { className?: string }) {
  return <div aria-hidden className={cx("skeleton-pulse bg-surface-hover", !className?.includes("rounded-") && "rounded-lg", className)} />;
}

/** Panel frame (same border and padding as <Panel>). */
function Frame({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx("rounded-xl border border-line-subtle bg-surface p-3", className)}>{children}</div>;
}

/** Card heading stand-in, for the full-page skeleton where the real CardHeader is not rendered yet. */
export function HeadingSkeleton({ action }: { action?: "pill" | "segment" }) {
  return (
    <div className="mb-3 flex items-start justify-between gap-3">
      <div className="flex-1">
        <Bone className="h-5 w-40 max-w-full" />
        <Bone className="mt-2 h-3.5 w-64 max-w-full" />
      </div>
      {action === "pill" && <Bone className="h-7 w-20 rounded-full" />}
      {action === "segment" && <Bone className="h-7 w-28 rounded-full" />}
    </div>
  );
}

/** 検索: input pill (44px) + four rows. */
export function SearchSkeleton() {
  return (
    <Frame>
      <Bone className="h-11 rounded-full" />
      <div className="mt-3 flex flex-col gap-2">
        {[0, 1, 2, 3].map((i) => (
          <Bone key={i} className="h-12" />
        ))}
      </div>
    </Frame>
  );
}

/** 立場: the figure (scatter area). The 注意 button is the real one in the card header. */
export function IdeologySkeleton() {
  return (
    <Frame>
      <div className="flex gap-2">
        <Bone className="h-9 flex-1 rounded-full" />
        <Bone className="h-9 w-24 rounded-full" />
      </div>
      <Bone className="mt-3 h-[22rem] md:h-[26rem]" />
    </Frame>
  );
}

/** 地図: an archipelago-like shape. The 地図/比例 segment is the real one in the card header. */
export function MapSkeleton() {
  return (
    <Frame>
      <div className="skeleton-pulse flex h-[24rem] items-center justify-center md:h-[30rem]" aria-hidden>
        <svg viewBox="0 0 200 220" className="h-full max-h-full w-auto fill-surface-hover">
          {/* 北海道 */}
          <ellipse cx="158" cy="30" rx="28" ry="20" transform="rotate(-15 158 30)" />
          {/* 本州 */}
          <path d="M150 58c10 6 8 22 0 34-8 14-18 26-30 38-12 12-26 22-42 30-14 7-28 10-38 8-6-1-6-8 0-11 14-7 28-14 40-24 12-10 22-22 30-34 8-12 14-24 22-34 6-7 12-10 18-7z" />
          {/* 四国 */}
          <ellipse cx="82" cy="182" rx="20" ry="8" transform="rotate(-12 82 182)" />
          {/* 九州 */}
          <ellipse cx="40" cy="190" rx="14" ry="20" transform="rotate(10 40 190)" />
          {/* 沖縄 */}
          <circle cx="14" cy="214" r="3" />
        </svg>
      </div>
    </Frame>
  );
}

/** 評価: six horizontal bars. */
export function QualitySkeleton() {
  return (
    <Frame>
      <div className="flex gap-2">
        <Bone className="h-7 w-24 rounded-full" />
        <Bone className="h-7 w-24 rounded-full" />
      </div>
      <div className="mt-4 flex flex-col gap-3">
        {["w-full", "w-11/12", "w-10/12", "w-9/12", "w-8/12", "w-7/12"].map((w, i) => (
          <div key={i} className="flex items-center gap-3">
            <Bone className="h-3.5 w-20 shrink-0" />
            <Bone className={cx("h-5", w)} />
          </div>
        ))}
      </div>
    </Frame>
  );
}

/** 議席: a donut. */
export function SeatsSkeleton() {
  return (
    <Frame>
      <div className="skeleton-pulse flex h-56 items-center justify-center" aria-hidden>
        <svg viewBox="0 0 120 120" className="size-44 fill-none stroke-surface-hover">
          <circle cx="60" cy="60" r="44" strokeWidth="22" />
        </svg>
      </div>
    </Frame>
  );
}

/** DetailPane position (only with ?person_id=): name bar and tab shapes. Not a dialog. */
export function DetailPaneSkeleton({ children }: { children?: ReactNode }) {
  return (
    <div
      aria-hidden={children ? undefined : true}
      className={cx(
        "fixed z-(--z-pane) flex flex-col overflow-hidden border border-line-strong bg-surface p-4 shadow-2xl",
        "inset-x-0 bottom-0 h-[70dvh] rounded-t-2xl",
        "md:inset-y-4 md:right-4 md:left-auto md:h-auto md:w-[420px] md:max-w-[calc(100%-2rem)] md:rounded-2xl",
      )}
    >
      {children ?? (
        <>
          <Bone className="h-6 w-40" />
          <Bone className="mt-2 h-3.5 w-28" />
          <Bone className="mt-2 h-3.5 w-52" />
          <div className="mt-5 flex gap-2">
            {[0, 1, 2, 3].map((i) => (
              <Bone key={i} className="h-8 w-16 rounded-full" />
            ))}
          </div>
          <Bone className="mt-4 h-40" />
          <Bone className="mt-3 h-24" />
        </>
      )}
    </div>
  );
}

/** The dashboard grid before the page shell exists (app/app/loading.tsx): header, then every card. */
export function DashboardSkeleton({ slowNotice }: { slowNotice?: ReactNode }) {
  const card = (children: ReactNode) => (
    <div className="rounded-2xl border border-line-subtle bg-surface p-4">{children}</div>
  );
  return (
    <div className="min-h-screen bg-linear-to-b from-page to-surface p-4">
      <p role="status" className="sr-only">
        ダッシュボードを読み込み中
      </p>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line-subtle bg-surface px-4 py-3">
          <div>
            <Bone className="h-7 w-36" />
            <Bone className="mt-2 h-3.5 w-56" />
          </div>
          <div className="flex gap-2">
            <Bone className="h-9 w-20 rounded-full" />
            <Bone className="h-9 w-44 rounded-full" />
            <Bone className="h-9 w-24 rounded-full" />
          </div>
        </div>
        {slowNotice}
        <div className="flex w-full flex-col gap-4 md:flex-row md:gap-0">
          <div className="flex w-full min-w-0 flex-col gap-4 md:basis-[60%]">
            {card(
              <>
                <HeadingSkeleton />
                <SearchSkeleton />
              </>,
            )}
            {card(
              <>
                <HeadingSkeleton action="pill" />
                <IdeologySkeleton />
              </>,
            )}
            {card(
              <>
                <HeadingSkeleton action="segment" />
                <MapSkeleton />
              </>,
            )}
          </div>
          <div aria-hidden className="w-1.5 shrink-0 rounded-full bg-line max-md:hidden" />
          <div className="flex w-full min-w-0 flex-col gap-4 md:basis-[40%]">
            {card(
              <>
                <HeadingSkeleton action="pill" />
                <QualitySkeleton />
              </>,
            )}
            {card(
              <>
                <HeadingSkeleton />
                <SeatsSkeleton />
              </>,
            )}
            {card(
              <>
                <HeadingSkeleton />
                <SeatsSkeleton />
              </>,
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
