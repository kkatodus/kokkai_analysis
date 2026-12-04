"use client";

/**
 * Per-panel loading for /app (mobile-guidance §4). Each card's body sits in its own Suspense boundary and
 * error boundary, so a panel swaps from its skeleton to real content as soon as its data arrives, and a
 * failed panel shows an inline error while the others stay usable.
 *
 * The 8-second notice lives outside the Suspense boundary (in the card, which is part of the hydrated
 * shell): React does not hydrate a server-rendered Suspense fallback, so a timer inside the skeleton would
 * never start on a direct visit.
 */

import { Component, createContext, Suspense, use, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { track } from "@/app/components/landing/track";

export type PanelId = "search" | "ideology" | "map" | "quality" | "seats_upper" | "seats_lower";
type Status = "loading" | "ready" | "error";

interface PanelStatusValue {
  status: Record<PanelId, Status>;
  set: (panel: PanelId, s: Status) => void;
}

const INITIAL: Record<PanelId, Status> = {
  search: "loading",
  ideology: "loading",
  map: "loading",
  quality: "loading",
  seats_upper: "loading",
  seats_lower: "loading",
};

const PanelStatusContext = createContext<PanelStatusValue>({ status: INITIAL, set: () => {} });

export function PanelStatusProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState(INITIAL);
  const set = useCallback((panel: PanelId, s: Status) => setStatus((prev) => (prev[panel] === s ? prev : { ...prev, [panel]: s })), []);
  const value = useMemo(() => ({ status, set }), [status, set]);
  return <PanelStatusContext.Provider value={value}>{children}</PanelStatusContext.Provider>;
}

export function usePanelStatus(): Record<PanelId, Status> {
  return useContext(PanelStatusContext).status;
}

/** Rendered inside a panel once its data has resolved. */
function ReadyMark({ panel }: { panel: PanelId }) {
  const { set } = useContext(PanelStatusContext);
  useEffect(() => set(panel, "ready"), [panel, set]);
  return null;
}

export function reload() {
  window.location.reload();
}

export function PanelError() {
  return (
    <div role="alert" className="flex flex-col items-center justify-center gap-3 rounded-xl border border-line-subtle bg-surface py-8 text-center text-body-md text-ink">
      <p>データを読み込めませんでした</p>
      <button
        type="button"
        onClick={reload}
        className="hit-target inline-flex h-11 items-center rounded-full border border-line bg-surface-raised px-4 text-label-md text-ink transition-colors hover:bg-surface-hover hover:text-ink-strong"
      >
        再読み込み
      </button>
    </div>
  );
}

class PanelErrorBoundary extends Component<{ panel: PanelId; onError: (p: PanelId) => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.error(`[dashboard] ${this.props.panel} failed to load`, error);
    this.props.onError(this.props.panel);
  }
  render() {
    return this.state.failed ? <PanelError /> : this.props.children;
  }
}

/** Skeleton until `children` stop suspending; an inline error if they throw. */
export function PanelBoundary({ panel, fallback, children }: { panel: PanelId; fallback: ReactNode; children: ReactNode }) {
  const { set } = useContext(PanelStatusContext);
  const onError = useCallback((p: PanelId) => set(p, "error"), [set]);
  return (
    <PanelErrorBoundary panel={panel} onError={onError}>
      <Suspense fallback={fallback}>
        {children}
        <ReadyMark panel={panel} />
      </Suspense>
    </PanelErrorBoundary>
  );
}

export const SLOW_MS = 8000;
const timeoutTracked = new Set<string>();

/** After 8 s still loading: 「読み込みに時間がかかっています」 + 再読み込み, and skeleton_timeout_shown once. */
export function SlowNotice({ panel, loading }: { panel: PanelId | "page"; loading: boolean }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!loading) return;
    const t = window.setTimeout(() => setSlow(true), SLOW_MS);
    return () => window.clearTimeout(t);
  }, [loading]);
  const show = loading && slow;
  useEffect(() => {
    if (!show || timeoutTracked.has(panel)) return;
    timeoutTracked.add(panel);
    track("skeleton_timeout_shown", { panel });
  }, [show, panel]);
  if (!show) return null;
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line-subtle bg-surface-raised px-3 py-2">
      <p className="text-guide-body text-ink">読み込みに時間がかかっています</p>
      <button
        type="button"
        onClick={reload}
        className="hit-target inline-flex h-11 items-center rounded-full border border-line bg-surface px-4 text-label-md text-ink transition-colors hover:bg-surface-hover hover:text-ink-strong"
      >
        再読み込み
      </button>
    </div>
  );
}

/** The panel's slow notice wired to its status. */
export function PanelSlowNotice({ panel }: { panel: PanelId }) {
  const status = usePanelStatus()[panel];
  return <SlowNotice panel={panel} loading={status === "loading"} />;
}

/** `use()` for a promise whose rejection should read as null (optional data such as the DetailPane's extras). */
const settledCache = new WeakMap<Promise<unknown>, Promise<unknown>>();
export function useSettled<T>(p: Promise<T>): T | null {
  let s = settledCache.get(p) as Promise<T | null> | undefined;
  if (!s) {
    // RSC props are React thenables (only `then` is guaranteed), so wrap before attaching the rejection handler
    s = Promise.resolve(p).then(
      (v) => v,
      () => null,
    );
    settledCache.set(p, s);
  }
  return use(s);
}
