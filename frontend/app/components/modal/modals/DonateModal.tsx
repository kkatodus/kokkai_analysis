"use client";

import { useCallback, useEffect, useState } from "react";
import { BiDonateHeart } from "react-icons/bi";
import { FaUserAlt } from "react-icons/fa";
import { IoAdd, IoRemove } from "react-icons/io5";
import { createCheckoutSession } from "@/app/lib/services/paymentService";
import { track } from "@vercel/analytics";
import { Button, IconButton } from "@/app/components/shared/Button";
import { selectedClass } from "@/app/components/shared/Chip";
import { cx } from "@/app/components/shared/cx";
import { Dialog } from "@/app/components/shared/Dialog";
import { ErrorState, Loading } from "@/app/components/shared/states";
import { SegmentedControl } from "@/app/components/shared/Tabs";

type DonateModalProps = {
  removeModal?: () => void;
};

type PlanId = "s" | "m" | "l";
type Plan = { id: PlanId; price: number; quantity: number; name: string };

const yen = (n: number) => `${n.toLocaleString("ja-JP")}円`;

export function DonateModal({ removeModal }: DonateModalProps) {
  const [donors, setDonors] = useState<string[] | null>(null);
  const [donorsFailed, setDonorsFailed] = useState(false);
  const [page, setPage] = useState<"donors" | "payment">("donors");
  const [subscription, setSubscription] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitFailed, setSubmitFailed] = useState(false);

  const [items, setItems] = useState<Record<PlanId, Plan>>({
    s: { id: "s", price: 100, quantity: 0, name: "ちょっと応援する" },
    m: { id: "m", price: 1000, quantity: 0, name: "もっと応援する" },
    l: { id: "l", price: 10000, quantity: 0, name: "めっちゃ応援する" },
  });

  const [publicListing, setPublicListing] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [affiliation, setAffiliation] = useState("");

  const totalPrice = Object.values(items).reduce((acc, it) => acc + it.price * it.quantity, 0);

  const loadDonors = useCallback(async (signal?: { cancelled: boolean }) => {
    setDonorsFailed(false);
    setDonors(null);
    try {
      const res = await fetch("/api/donors", { cache: "no-store" });
      if (!res.ok) throw new Error(`Request failed: ${res.status}`);
      const data = (await res.json()) as { donors: string[] };
      if (!signal?.cancelled) setDonors(Array.isArray(data.donors) ? data.donors : []);
    } catch {
      if (!signal?.cancelled) setDonorsFailed(true);
    }
  }, []);

  useEffect(() => {
    track("ViewDonationModal", { page: "donors" });
    const signal = { cancelled: false };
    void loadDonors(signal);
    return () => {
      signal.cancelled = true;
    };
  }, [loadDonors]);

  const hasChanges = () => {
    return (
      totalPrice > 0 ||
      publicListing ||
      displayName.trim().length > 0 ||
      affiliation.trim().length > 0
    );
  };

  const close = () => {
    if (isSubmitting) {
      return;
    }
    
    if (hasChanges()) {
      const confirmed = window.confirm(
        "入力した内容が失われますが、よろしいですか？\n\n次回開いたときに最初からやり直す必要があります。"
      );
      if (!confirmed) {
        return;
      }
    }
    
    track("CloseDonationModal", { location: "donation_modal" });
    removeModal?.();
  };

  const makePayment = async () => {
    setIsSubmitting(true);
    setSubmitFailed(false);
    try {
      // If consent checkbox is ticked, require a display name to avoid publishing billing name.
      const trimmedDisplayName = displayName.trim();
      const consentData = publicListing && trimmedDisplayName
        ? {
            publicListing: true,
            displayName: trimmedDisplayName,
            affiliation: affiliation.trim() || undefined,
          }
        : undefined;

      track("StartCheckout", {
        type: subscription ? "subscription" : "one_time",
        totalPrice,
        sQty: items.s.quantity,
        mQty: items.m.quantity,
        lQty: items.l.quantity,
        publicListing,
      });
      const { url } = await createCheckoutSession({
        subscription,
        items,
        donorConsent: consentData,
      });
      window.location.href = url;
    } catch {
      setSubmitFailed(true);
    } finally {
      setIsSubmitting(false);
    }
  };

  const footer =
    page === "donors" ? (
      <>
        <Button
          icon={<FaUserAlt className="size-3.5" />}
          onClick={() => {
            track("ManageSubscriptionClick", { location: "donation_modal_donors" });
            const url = process.env.NEXT_PUBLIC_STRIPE_LOGIN_REDIRECT || "";
            if (url) window.location.href = url;
          }}
        >
          サブスクリプションの管理
        </Button>
        <Button
          variant="primary"
          icon={<BiDonateHeart className="size-4" />}
          onClick={() => {
            track("OpenDonationPayment", { location: "donation_modal_donors" });
            setPage("payment");
            track("ViewDonationModal", { page: "payment" });
          }}
        >
          募金する
        </Button>
      </>
    ) : (
      <>
        <Button onClick={() => setPage("donors")}>戻る</Button>
        <Button
          variant="primary"
          onClick={makePayment}
          disabled={totalPrice === 0 || (publicListing && !displayName.trim())}
          busy={isSubmitting}
        >
          {isSubmitting ? "支払い画面を準備中…" : "支払い画面へ"}
        </Button>
      </>
    );

  return (
    <Dialog title={page === "donors" ? "ご支援いただいた皆さま" : "KOKKAI DOC に募金する（寄附金控除の対象外）"} onClose={close} footer={footer} width="lg">
      {page === "donors" ? (
        <div className="flex flex-col gap-4 text-body-md">
          {!donorsFailed && donors !== null && donors.length > 0 ? (
            <>
              <p>
                KOKKAI DOCの活動を支えてくださった皆さまのお名前を、感謝を込めて掲載しています。掲載名の変更・非掲載をご希望の方は
                <span className="whitespace-nowrap text-link">kokkai.doc[アット]gmail.com</span>
                までご連絡ください。
              </p>
              <div className="max-h-[40dvh] overflow-auto rounded-xl border border-line-subtle bg-surface-raised p-3">
                <ul className="flex flex-wrap justify-center gap-2">
                  {donors.map((d) => (
                    <li key={d} className="rounded-lg border border-line bg-surface px-2 py-1 text-body-sm">
                      {d}
                    </li>
                  ))}
                </ul>
              </div>
            </>
          ) : (
            <div className="rounded-xl border border-line-subtle bg-surface-raised p-4">
              {donorsFailed && <ErrorState message="支援者の一覧を読み込めませんでした。" onRetry={() => void loadDonors()} />}
              {!donorsFailed && donors === null && <Loading />}
              {!donorsFailed && donors !== null && donors.length === 0 && (
                <p className="text-center text-ink-muted">
                  募金時に掲載を希望された方のお名前を、ここに掲載いたします。詳しくは
                  <a href="/privacy#donors-publication" className="text-link underline" target="_blank" rel="noreferrer">
                    プライバシーポリシー
                  </a>
                  をご確認ください。
                </p>
              )}
            </div>
          )}

          <p>
            KOKKAI DOC は、一人のエンジニアが運営するプロジェクトです。日本の政治を見やすく、わかりやすく、調べやすくすることを目指しています。皆さまの温かいご協力が、より開かれた民主主義の実現につながります。何卒よろしくお願い申し上げます。
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2 text-body-md">
            <p>KOKKAI DOC は、一人のエンジニアが運営するプロジェクトです。理念にご賛同いただけましたら、ぜひご支援をご検討ください。</p>
            <p>サブスクリプション形式でもご支援いただけます。長期的にKOKKAI DOCの活動をご支援いただける方は、ぜひご検討ください。</p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <SegmentedControl
              label="支援の方法"
              size="md"
              value={subscription ? "subscription" : "one_time"}
              onChange={(v) => {
                track("DonationTypeSelect", { type: v });
                setSubscription(v === "subscription");
              }}
              items={[
                { value: "one_time", label: "今回だけ応援する" },
                { value: "subscription", label: "長期的に応援する（月額）" },
              ]}
            />
            <div className="text-body-md">
              {subscription ? "月額：" : "合計："}
              <span className="tabular-nums text-title-md text-ink-strong">{yen(totalPrice)}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {(["s", "m", "l"] as const).map((key) => (
              <PlanCard
                key={key}
                item={items[key]}
                onChangeQuantity={(qty) => setItems((prev) => ({ ...prev, [key]: { ...prev[key], quantity: qty } }))}
              />
            ))}
          </div>

          <div className="rounded-xl border border-line-subtle bg-surface-raised p-4">
            <div className="flex flex-col gap-3">
              <label className="flex items-start gap-2 text-body-sm">
                <input
                  type="checkbox"
                  checked={publicListing}
                  onChange={(e) => setPublicListing(e.target.checked)}
                  className="mt-0.5 size-4 shrink-0 cursor-pointer accent-primary"
                />
                <span>
                  寄付者一覧に表示名を掲載することに同意します
                  <span className="text-ink-muted">（任意）</span>
                  <a href="/privacy#donors-publication" className="ml-1 text-link underline" target="_blank" rel="noreferrer">
                    詳細
                  </a>
                </span>
              </label>

              {publicListing && (
                <div className="flex flex-col gap-2 pl-6">
                  <div className="flex flex-col gap-1">
                    <label htmlFor="display-name" className="text-caption font-semibold text-ink-strong">
                      表示名（必須）
                    </label>
                    <input
                      id="display-name"
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value.slice(0, 100))}
                      placeholder="例：山田太郎、yamada_taro"
                      className="h-10 rounded-full border border-line-strong bg-surface-control px-4 text-body-sm text-ink-strong placeholder:text-ink-muted"
                      maxLength={100}
                      required
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label htmlFor="affiliation" className="text-caption font-semibold text-ink-strong">
                      所属・肩書（任意）
                    </label>
                    <input
                      id="affiliation"
                      type="text"
                      value={affiliation}
                      onChange={(e) => setAffiliation(e.target.value.slice(0, 100))}
                      placeholder="例：株式会社○○、○○大学教授"
                      className="h-10 rounded-full border border-line-strong bg-surface-control px-4 text-body-sm text-ink-strong placeholder:text-ink-muted"
                      maxLength={100}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {publicListing && !displayName.trim() && (
            <p role="alert" className="rounded-lg bg-warning-soft px-3 py-2 text-body-sm text-on-warning-soft">
              寄付者一覧への掲載を希望される場合は、表示名を入力してください。
            </p>
          )}

          {submitFailed && (
            <p role="alert" className="rounded-lg bg-error-soft px-3 py-2 text-body-sm text-on-error-soft">
              決済を始められませんでした。時間をおいて、もう一度お試しください。
            </p>
          )}

          <p className="text-body-sm text-ink-muted">
            決済は Stripe（カナダ法人）により処理され、決済情報は国外で取り扱われます。
          </p>
        </div>
      )}
    </Dialog>
  );
}

function PlanCard({ item, onChangeQuantity }: { item: Plan; onChangeQuantity: (qty: number) => void }) {
  const chosen = item.quantity > 0;
  return (
    <div className={cx("rounded-xl border p-3", chosen ? selectedClass : "border-line bg-surface-raised text-ink")}>
      <div className="text-title-sm text-ink-strong">{item.name}</div>
      <div className="text-data text-ink-muted">{yen(item.price)}</div>
      <div className="mt-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <IconButton label={`${item.name}を1つ減らす`} disabled={item.quantity === 0} onClick={() => onChangeQuantity(Math.max(0, item.quantity - 1))}>
            <IoRemove className="size-4" />
          </IconButton>
          <span className="w-6 text-center tabular-nums text-title-sm text-ink-strong" aria-live="polite">
            {item.quantity}
          </span>
          <IconButton label={`${item.name}を1つ増やす`} onClick={() => onChangeQuantity(item.quantity + 1)}>
            <IoAdd className="size-4" />
          </IconButton>
        </div>
        <div className="text-caption text-ink-muted">
          小計：<span className="tabular-nums text-ink-strong">{yen(item.price * item.quantity)}</span>
        </div>
      </div>
    </div>
  );
}
