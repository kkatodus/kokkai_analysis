"use client";

import { useEffect, useState } from "react";
import { InlineDonationCard } from "./InlineDonationCard";

type ReturningVisitorDonationCardProps = {
  onDonate: () => void;
};

const VISIT_COUNT_KEY = "kokkaidoc.visit_count";
const DISMISSED_KEY = "kokkaidoc.donation_card_dismissed";
const MIN_VISITS = 3;

/**
 * Dismissible inline donation card shown only to returning visitors (visit count >= 3).
 * Tracks visit count and dismissal state in localStorage.
 */
export function ReturningVisitorDonationCard({ onDonate }: ReturningVisitorDonationCardProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    try {
      // Check if already dismissed
      const dismissed = window.localStorage.getItem(DISMISSED_KEY);
      if (dismissed === "1") return;

      // Increment visit count
      const countRaw = window.localStorage.getItem(VISIT_COUNT_KEY);
      const count = countRaw ? parseInt(countRaw, 10) : 0;
      const newCount = count + 1;
      window.localStorage.setItem(VISIT_COUNT_KEY, String(newCount));

      // Show card if visit count >= MIN_VISITS
      if (newCount >= MIN_VISITS) {
        setVisible(true);
      }
    } catch {
      // localStorage unavailable
    }
  }, []);

  const handleDismiss = () => {
    setVisible(false);
    try {
      window.localStorage.setItem(DISMISSED_KEY, "1");
    } catch {
      // localStorage unavailable
    }
  };

  if (!visible) return null;

  return (
    <div className="mb-4">
      <InlineDonationCard variant="full" dismissible onDismiss={handleDismiss} onDonate={onDonate} />
    </div>
  );
}
