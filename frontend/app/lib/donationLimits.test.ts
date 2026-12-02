import { test } from "node:test";
import assert from "node:assert/strict";
import { checkDonationCustomer, checkDonationItems } from "./donationLimits.ts";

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
