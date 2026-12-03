/**
 * Bot filter for Vercel Web Analytics (components/analytics/VercelAnalytics.tsx).
 * Pure module so `node --test` can load it; the browser globals are passed in.
 */

export const OPT_OUT_KEY = "va-opt-out";

const BOT_UA = /bot|crawl|spider|headless/i;

export type AnalyticsEnv = {
  webdriver?: boolean;
  userAgent?: string;
  /** Reads localStorage; may throw (private mode, blocked storage). */
  getItem?: (key: string) => string | null;
};

/** True when the event should be dropped: automated browser, crawler-like UA, or the per-browser opt-out flag. */
export function shouldDropAnalytics(env: AnalyticsEnv): boolean {
  if (env.webdriver) return true;
  if (env.userAgent && BOT_UA.test(env.userAgent)) return true;
  try {
    if (env.getItem?.(OPT_OUT_KEY)) return true;
  } catch {
    // Storage unavailable: keep the event.
  }
  return false;
}
