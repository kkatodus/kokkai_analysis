"use client";

import { BiDonateHeart } from "react-icons/bi";
import { IoClose } from "react-icons/io5";
import { Button, IconButton } from "@/app/components/shared/Button";
import { cx } from "@/app/components/shared/cx";

type InlineDonationCardProps = {
  variant?: "compact" | "full";
  dismissible?: boolean;
  onDismiss?: () => void;
  onDonate: () => void;
};

/**
 * Inline donation card shown at the end of member detail view or as a dismissible card for returning visitors.
 * Never shown as a modal - always inline in the page flow.
 */
export function InlineDonationCard({ variant = "full", dismissible = false, onDismiss, onDonate }: InlineDonationCardProps) {
  if (variant === "compact") {
    return (
      <div className="relative rounded-xl border border-primary-line bg-linear-to-br from-primary-soft to-secondary-soft p-4">
        {dismissible && onDismiss && (
          <IconButton label="閉じる" onClick={onDismiss} className="absolute top-2 right-2">
            <IoClose className="size-4" />
          </IconButton>
        )}
        <div className="flex items-start gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary">
            <BiDonateHeart className="size-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-title-sm text-ink-strong">このプロジェクトを支援</h3>
            <p className="mt-1 text-body-sm text-ink">
              KOKKAI DOCの開発・運営を継続するためのご支援をお願いします。
            </p>
            <Button variant="primary" size="sm" onClick={onDonate} className="mt-3">
              募金する
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={cx("rounded-xl border border-primary-line bg-linear-to-br from-primary-soft to-secondary-soft p-6", dismissible && "relative")}>
      {dismissible && onDismiss && (
        <IconButton label="閉じる" onClick={onDismiss} className="absolute top-3 right-3">
          <IoClose className="size-4" />
        </IconButton>
      )}
      <div className="flex items-start gap-4">
        <div className="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary">
          <BiDonateHeart className="size-6" />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-title-md text-ink-strong">このプロジェクトを支援してください</h3>
          <p className="mt-2 text-body-md text-ink">
            KOKKAI DOCは市民による民主主義の可視化プロジェクトです。国会議員の発言、投票記録、選挙履歴などのデータを分析し、誰でも無料でアクセスできる形で公開しています。
          </p>
          <p className="mt-2 text-body-md text-ink">
            このプロジェクトの開発・運営を継続し、より多くのデータを追加していくために、皆様のご支援をお願いします。
          </p>
          <div className="mt-4">
            <Button variant="primary" icon={<BiDonateHeart className="size-4" />} onClick={onDonate}>
              募金する
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
