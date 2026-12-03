import { test } from "node:test";
import assert from "node:assert/strict";
import {
  canIncrementQuantity,
  checkDonationCustomer,
  checkDonationItems,
  DONATION_LIMIT_NOTE,
  isDonationLimitReached,
  MAX_QUANTITY_PER_ITEM,
  MAX_TOTAL_QUANTITY,
} from "./donationLimits.ts";

test("items within limits pass (the modal's shape, extra fields ignored)", () => {
  const items = {
    s: { id: "s", price: 100, quantity: 50, name: "ちょっと応援する" },
    m: { id: "m", price: 1000, quantity: 50, name: "もっと応援する" },
    l: { id: "l", price: 10000, quantity: 0, name: "めっちゃ応援する" },
  };
  assert.equal(checkDonationItems(items), null);
});

test("per-item, total, key-count and type limits", () => {
  assert.match(checkDonationItems({ s: { quantity: 51 } }) ?? "", /0 to 50/);
  assert.match(checkDonationItems({ s: { quantity: -1 } }) ?? "", /0 to 50/);
  assert.match(checkDonationItems({ s: { quantity: 1.5 } }) ?? "", /0 to 50/);
  assert.match(checkDonationItems({ s: { quantity: "3" } }) ?? "", /0 to 50/);
  assert.match(
    checkDonationItems({ s: { quantity: 50 }, m: { quantity: 50 }, l: { quantity: 1 } }) ?? "",
    /at most 100/,
  );
  const many = Object.fromEntries(Array.from({ length: 11 }, (_, i) => [`k${i}`, { quantity: 0 }]));
  assert.equal(checkDonationItems(many), "Too many items");
  assert.equal(checkDonationItems(null), "Missing `items`");
  assert.equal(checkDonationItems([]), "Missing `items`");
});

test("customer email and name", () => {
  assert.equal(checkDonationCustomer(undefined), null);
  assert.equal(checkDonationCustomer({ email: "a@example.com", name: "山田" }), null);
  assert.equal(checkDonationCustomer({ email: "nope" }), "Invalid email");
  assert.equal(checkDonationCustomer({ email: "a@b" }), "Invalid email");
  assert.equal(checkDonationCustomer({ email: "a b@example.com" }), "Invalid email");
  assert.match(checkDonationCustomer({ email: "a@example.com", name: "x".repeat(101) }) ?? "", /100/);
});

test("+ button: enabled below both limits, disabled at 50 for a plan or 100 in total", () => {
  assert.equal(canIncrementQuantity(0, 0), true);
  assert.equal(canIncrementQuantity(49, 49), true);
  assert.equal(canIncrementQuantity(MAX_QUANTITY_PER_ITEM, MAX_QUANTITY_PER_ITEM), false);
  assert.equal(canIncrementQuantity(30, 99), true);
  assert.equal(canIncrementQuantity(30, MAX_TOTAL_QUANTITY), false);
  assert.equal(canIncrementQuantity(0, MAX_TOTAL_QUANTITY), false);
});

test("limit note shows once a plan or the total reaches its limit", () => {
  assert.equal(isDonationLimitReached([0, 0, 0]), false);
  assert.equal(isDonationLimitReached([49, 30, 20]), false);
  assert.equal(isDonationLimitReached([50, 0, 0]), true);
  assert.equal(isDonationLimitReached([40, 40, 20]), true);
  assert.equal(DONATION_LIMIT_NOTE, "ご支援は各プラン50口・合計100口までです");
});

test("every quantity the + button allows is accepted by checkDonationItems", () => {
  // Click + greedily on s, then m, then l, as long as the button is enabled.
  const q = { s: 0, m: 0, l: 0 };
  for (const k of ["s", "m", "l"] as const) {
    while (canIncrementQuantity(q[k], q.s + q.m + q.l)) q[k] += 1;
  }
  assert.deepEqual(q, { s: 50, m: 50, l: 0 });
  assert.equal(
    checkDonationItems({ s: { quantity: q.s }, m: { quantity: q.m }, l: { quantity: q.l } }),
    null,
  );
});
