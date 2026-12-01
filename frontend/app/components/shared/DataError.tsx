"use client";

import { useState } from "react";
import { Button } from "@/app/components/shared/Button";
import { Card } from "@/app/components/shared/Card";

interface DataErrorProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
  className?: string;
}

/**
 * Data loading error component with Japanese messaging
 * Shows clear error state and retry button
 */
export function DataError({ 
  title = "データを読み込めませんでした", 
  message = "サーバーへの接続に失敗しました。しばらく経ってから再度お試しください。",
  onRetry,
  className = "",
}: DataErrorProps) {
  const [isRetrying, setIsRetrying] = useState(false);

  const handleRetry = async () => {
    if (!onRetry) return;
    setIsRetrying(true);
    try {
      await onRetry();
    } finally {
      setIsRetrying(false);
    }
  };

  return (
    <Card className={`p-6 text-center ${className}`}>
      <div className="flex flex-col items-center gap-4">
        <div className="text-red-500 text-4xl">⚠️</div>
        <div>
          <h3 className="text-lg font-semibold text-gray-900 mb-2">{title}</h3>
          <p className="text-sm text-gray-600">{message}</p>
        </div>
        {onRetry && (
          <Button
            onClick={handleRetry}
            disabled={isRetrying}
            className="mt-2"
          >
            {isRetrying ? "再試行中..." : "再試行"}
          </Button>
        )}
      </div>
    </Card>
  );
}

/**
 * Inline data error (smaller, for use within panels)
 */
export function InlineDataError({ 
  message = "データを読み込めませんでした",
  onRetry,
  className = "",
}: Omit<DataErrorProps, "title">) {
  const [isRetrying, setIsRetrying] = useState(false);

  const handleRetry = async () => {
    if (!onRetry) return;
    setIsRetrying(true);
    try {
      await onRetry();
    } finally {
      setIsRetrying(false);
    }
  };

  return (
    <div className={`flex items-center gap-3 p-3 bg-red-50 border border-red-200 rounded-md ${className}`}>
      <span className="text-red-500 text-xl">⚠️</span>
      <span className="text-sm text-red-700 flex-1">{message}</span>
      {onRetry && (
        <button
          onClick={handleRetry}
          disabled={isRetrying}
          className="text-sm text-red-600 hover:text-red-800 underline disabled:opacity-50"
        >
          {isRetrying ? "..." : "再試行"}
        </button>
      )}
    </div>
  );
}
