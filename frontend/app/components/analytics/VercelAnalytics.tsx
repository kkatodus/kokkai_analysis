"use client";

import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";
import { shouldDropAnalytics } from "@/app/lib/analyticsFilter";

/** Vercel Web Analytics without automated browsers, crawlers, or browsers that set localStorage "va-opt-out". */
export function VercelAnalytics() {
  return (
    <Analytics
      beforeSend={(event: BeforeSendEvent) =>
        shouldDropAnalytics({
          webdriver: navigator.webdriver,
          userAgent: navigator.userAgent,
          getItem: (key) => window.localStorage.getItem(key),
        })
          ? null
          : event
      }
    />
  );
}
