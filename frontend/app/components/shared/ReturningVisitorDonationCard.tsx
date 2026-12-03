"use client";

import { useEffect, useState } from "react";
import { InlineDonationCard } from "./InlineDonationCard";

type ReturningVisitorDonationCardProps = {
  onDonate: () => void;
};

const VISIT_COUNT_KEY = "kokkaidoc.visit_count";
const DISMISSED_KEY = "kokkaidoc.donation_card_dismissed";
const LAST_VISIT_DAY_KEY = "kokkaidoc.last_visit_day";
const MIN_VISITS = 3;

/**
 * Dismissible inline donation card shown only to returning visitors (visits on 3 or more different days).
 * Tracks the visit count (at most one per day, so reloads don't count) and dismissal state in localStorage.
 */
export function ReturningVisitorDonationCard({ onDonate }: ReturningVisitorDonationCardProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    try {
      // Check if already dismissed
      const dismissed = window.localStorage.getItem(DISMISSED_KEY);
      if (dismissed === "1") return;

      // Count at most one visit per day
      const countRaw = window.localStorage.getItem(VISIT_COUNT_KEY);
      let newCount = countRaw ? parseInt(countRaw, 10) || 0 : 0;
      const today = new Date().toISOString().slice(0, 10);
      if (window.localStorage.getItem(LAST_VISIT_DAY_KEY) !== today) {
        newCount += 1;
        window.localStorage.setItem(VISIT_COUNT_KEY, String(newCount));
        window.localStorage.setItem(LAST_VISIT_DAY_KEY, today);
      }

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
