"use client";

import type { ReactNode } from "react";
import { useLinkStatus } from "next/link";
import { Spinner } from "./states";

/**
 * Put inside a next/link (or ButtonLink) to show a spinner and `pendingLabel` from the click until the next
 * page starts rendering, so a slow server page never looks like a dead button.
 */
export function LinkPending({ children, pendingLabel = "読み込み中…" }: { children: ReactNode; pendingLabel?: string }) {
  const { pending } = useLinkStatus();
  return pending ? (
    <span role="status" className="inline-flex items-center gap-2">
      <Spinner />
      {pendingLabel}
    </span>
  ) : (
    <>{children}</>
  );
}
