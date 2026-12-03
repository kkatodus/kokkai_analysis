import { test } from "node:test";
import assert from "node:assert/strict";
import { createLastGoodStore, withLastGood } from "./lastGood.ts";

function quiet() {
  const warnings: string[] = [];
  return { warnings, warn: (m: string) => void warnings.push(m) };
}

test("first-ever failure rethrows the original error (no stored value)", async () => {
  const store = createLastGoodStore();
  const { warn, warnings } = quiet();
  const err = new Error("TimeoutError");
  await assert.rejects(withLastGood("k", () => Promise.reject(err), { store, warn }), (e) => e === err);
  assert.equal(warnings.length, 0);
  assert.equal(store.values.has("k"), false);
});

test("success stores the value; a later failure returns it and warns", async () => {
  const store = createLastGoodStore();
  const { warn, warnings } = quiet();
  let t = 1000;
  const now = () => t;
  assert.deepEqual(await withLastGood("k", async () => ({ v: 1 }), { store, warn, now }), { v: 1 });
  t = 6000;
  const got = await withLastGood("k", () => Promise.reject(new Error("TimeoutError")), { store, warn, now });
  assert.deepEqual(got, { v: 1 });
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /k fetch failed; serving last good value from 5s ago/);
});

test("a fresh success replaces the stored value and timestamp", async () => {
  const store = createLastGoodStore();
  let t = 1;
  const now = () => t;
  await withLastGood("k", async () => "old", { store, now });
  t = 2;
  await withLastGood("k", async () => "new", { store, now });
  assert.deepEqual(store.values.get("k"), { value: "new", at: 2 });
  const got = await withLastGood("k", () => Promise.reject(new Error("x")), { store, now, warn: () => {} });
  assert.equal(got, "new");
});

test("single-flight: N concurrent callers trigger exactly one fetch", async () => {
  const store = createLastGoodStore();
  let calls = 0;
  let release!: (v: string) => void;
  const fetcher = () => {
    calls++;
    return new Promise<string>((r) => (release = r));
  };
  const callers = Array.from({ length: 10 }, () => withLastGood("k", fetcher, { store }));
  await Promise.resolve(); // let the deferred fetcher start
  assert.equal(store.inFlight.size, 1);
  release("shared");
  const results = await Promise.all(callers);
  assert.equal(calls, 1);
  assert.deepEqual(results, Array(10).fill("shared"));
});

test("in-flight entry clears after success, and the next call fetches again", async () => {
  const store = createLastGoodStore();
  let calls = 0;
  await withLastGood("k", async () => ++calls, { store });
  assert.equal(store.inFlight.size, 0);
  await withLastGood("k", async () => ++calls, { store });
  assert.equal(calls, 2);
});

test("in-flight entry clears after failure (with and without a stored value)", async () => {
  const store = createLastGoodStore();
  await assert.rejects(withLastGood("k", () => Promise.reject(new Error("x")), { store }));
  assert.equal(store.inFlight.size, 0);
  await withLastGood("k", async () => 1, { store });
  await withLastGood("k", () => Promise.reject(new Error("y")), { store, warn: () => {} });
  assert.equal(store.inFlight.size, 0);
});

test("a fetcher that throws synchronously does not leave a stuck in-flight entry", async () => {
  const store = createLastGoodStore();
  await assert.rejects(
    withLastGood("k", () => {
      throw new Error("sync");
    }, { store }),
  );
  assert.equal(store.inFlight.size, 0);
});

test("keys are independent", async () => {
  const store = createLastGoodStore();
  await withLastGood("ideology", async () => "I", { store });
  await assert.rejects(withLastGood("speechQualityAggregate", () => Promise.reject(new Error("x")), { store }));
});
