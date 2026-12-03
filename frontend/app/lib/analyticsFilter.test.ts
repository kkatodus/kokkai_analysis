import { test } from "node:test";
import assert from "node:assert/strict";
import { OPT_OUT_KEY, shouldDropAnalytics } from "./analyticsFilter.ts";

const CHROME =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const noStorage = () => null;

test("normal Chrome UA passes", () => {
  assert.equal(shouldDropAnalytics({ webdriver: false, userAgent: CHROME, getItem: noStorage }), false);
});

test("navigator.webdriver drops the event", () => {
  assert.equal(shouldDropAnalytics({ webdriver: true, userAgent: CHROME, getItem: noStorage }), true);
});

for (const ua of [
  "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
  "Mozilla/5.0 (compatible; AhrefsBot/7.0)",
  "Screaming Frog SEO Crawler/20.0",
  "Mozilla/5.0 (compatible; Baiduspider/2.0)",
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/131.0.0.0 Safari/537.36",
]) {
  test(`bot-like UA drops: ${ua.slice(0, 50)}`, () => {
    assert.equal(shouldDropAnalytics({ webdriver: false, userAgent: ua, getItem: noStorage }), true);
  });
}

test("va-opt-out in localStorage drops the event", () => {
  const getItem = (k: string) => (k === OPT_OUT_KEY ? "1" : null);
  assert.equal(OPT_OUT_KEY, "va-opt-out");
  assert.equal(shouldDropAnalytics({ webdriver: false, userAgent: CHROME, getItem }), true);
});

test("localStorage that throws keeps the event", () => {
  const getItem = () => {
    throw new Error("SecurityError");
  };
  assert.equal(shouldDropAnalytics({ webdriver: false, userAgent: CHROME, getItem }), false);
});
