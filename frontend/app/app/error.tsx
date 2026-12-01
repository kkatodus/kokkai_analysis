"use client";

/**
 * Error boundary for the /app dashboard page
 * Catches errors from server components (data loading failures)
 */

import { useEffect } from "react";
import { PageShell } from "@/app/components/shared/PageShell";
import { SiteHeader } from "@/app/components/shared/SiteHeader";
import { SiteFooter } from "@/app/components/shared/SiteFooter";
import { DataError } from "@/app/components/shared/DataError";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Dashboard error:", error);
  }, [error]);

  return (
    <PageShell header={<SiteHeader />} footer={<SiteFooter />}>
      <div className="container mx-auto px-4 py-12">
        <DataError
          title="ダッシュボードを読み込めませんでした"
          message="バックエンドAPIへの接続に失敗しました。サーバーがダウンしているか、ネットワークに問題がある可能性があります。しばらく経ってから再度お試しください。"
          onRetry={reset}
          className="max-w-2xl mx-auto"
        />
      </div>
    </PageShell>
  );
}
