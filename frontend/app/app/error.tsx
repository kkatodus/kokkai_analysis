"use client";

/**
 * Error boundary for the /app dashboard: the member, ideology and member-table fetches throw
 * instead of falling back to empty data, so a failed load lands here with a retry.
 */

import { useEffect } from "react";
import { PageShell } from "@/app/components/shared/PageShell";
import { SiteHeader } from "@/app/components/shared/SiteHeader";
import { SiteFooter } from "@/app/components/shared/SiteFooter";
import { Card } from "@/app/components/shared/Card";
import { ErrorState } from "@/app/components/shared/states";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("Dashboard error:", error);
  }, [error]);

  return (
    <PageShell header={<SiteHeader />} footer={<SiteFooter />}>
      <Card className="mx-auto my-12 max-w-2xl">
        <h1 className="text-center text-title-md text-ink-strong">ダッシュボードを読み込めませんでした</h1>
        <ErrorState message="データの読み込みに失敗しました。しばらく経ってから、もう一度お試しください。" onRetry={reset} />
      </Card>
    </PageShell>
  );
}
