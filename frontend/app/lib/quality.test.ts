import { test } from "node:test";
import assert from "node:assert/strict";
import type { QualityExchange } from "@/app/types";
import { committeeBreakdown, percentileBand, ranksHighFirst, rankWithTies } from "./quality.ts";

test("rankWithTies: equal values share a rank and the next rank skips", () => {
  assert.deepEqual(rankWithTies([1, 1, 1, 0.5, 0.5, 0.2]), [
    { rank: 1, tied: 3 },
    { rank: 1, tied: 3 },
    { rank: 1, tied: 3 },
    { rank: 4, tied: 2 },
    { rank: 4, tied: 2 },
    { rank: 6, tied: 1 },
  ]);
});

test("rankWithTies: equal fractions computed differently still tie", () => {
  assert.deepEqual(rankWithTies([1 / 3, 2 / 6, 0.1 + 0.2, 0.3]).map((r) => r.rank), [1, 1, 3, 3]);
});

test("rankWithTies: empty and single", () => {
  assert.deepEqual(rankWithTies([]), []);
  assert.deepEqual(rankWithTies([0.4]), [{ rank: 1, tied: 1 }]);
});

test("percentileBand: a large tie at the top is placed at its middle", () => {
  const peers = [...Array(163).fill(1), ...Array.from({ length: 556 }, (_, i) => 0.5 + i / 2000)];
  const b = percentileBand(1, peers);
  assert.ok(b);
  assert.equal(b.better, 0);
  assert.equal(b.tied, 163);
  assert.equal(b.total, 719);
  assert.equal(b.label, "上位10〜25%");
});

test("percentileBand: bands from top to bottom", () => {
  const peers = Array.from({ length: 100 }, (_, i) => i); // 0..99, all distinct
  assert.equal(percentileBand(99, peers)?.label, "上位10%以内");
  assert.equal(percentileBand(80, peers)?.label, "上位10〜25%");
  assert.equal(percentileBand(60, peers)?.label, "上位25〜50%");
  assert.equal(percentileBand(30, peers)?.label, "下位25〜50%");
  assert.equal(percentileBand(0, peers)?.label, "下位25%以内");
});

test("percentileBand: lower is better flips the order", () => {
  const peers = Array.from({ length: 100 }, (_, i) => i);
  assert.equal(percentileBand(0, peers, false)?.label, "上位10%以内");
});

test("percentileBand: no peers gives no band", () => {
  assert.equal(percentileBand(0.5, []), null);
});

const ex = (o: Partial<QualityExchange>): QualityExchange =>
  ({
    role: "questioner",
    start_speech_id: "x",
    issue_id: "i",
    date: "2020-01-01",
    house: "衆議院",
    meeting: "予算委員会",
    questioner: "q",
    questioner_group: null,
    orders: [],
    function: "policy",
    contribution: "substantive",
    issues: [],
    responsible: "none",
    outcomes: [],
    topic: "",
    reason: "",
    model: "m",
    ...o,
  }) as QualityExchange;

test("committeeBreakdown: groups by house + committee and role", () => {
  const rows = committeeBreakdown([
    ex({ outcomes: ["new_information"] }),
    ex({ contribution: "none" }),
    ex({ house: "参議院" }),
    ex({ role: "answerer", contribution: "limited", outcomes: ["new_information"] }),
    ex({ role: "both", meeting: "内閣委員会" }),
  ]);
  const find = (house: string, meeting: string, role: string) =>
    rows.find((r) => r.house === house && r.meeting === meeting && r.role === role);
  assert.deepEqual(find("衆議院", "予算委員会", "questioner"), {
    house: "衆議院", meeting: "予算委員会", role: "questioner", n: 2, substantive: 1, newInformation: 1,
  });
  assert.equal(find("参議院", "予算委員会", "questioner")?.n, 1);
  assert.equal(find("衆議院", "予算委員会", "answerer")?.newInformation, 1);
  assert.equal(find("衆議院", "内閣委員会", "questioner")?.n, 1);
  assert.equal(find("衆議院", "内閣委員会", "answerer")?.n, 1);
  assert.equal(rows[0].n, 2);
});

test("ranksHighFirst: a row keeps its rank and 同率 count in 高い順 and 低い順", () => {
  const rows = [
    { id: "a", v: 1 },
    { id: "b", v: 1 },
    { id: "c", v: 1 },
    { id: "d", v: 0.5 },
    { id: "e", v: 0.2 },
  ];
  const rankOf = (list: typeof rows) => {
    const ranks = ranksHighFirst(list.map((r) => r.v));
    return Object.fromEntries(list.map((r, i) => [r.id, ranks[i]]));
  };
  const desc = rankOf([...rows].sort((x, y) => y.v - x.v));
  const asc = rankOf([...rows].sort((x, y) => x.v - y.v));
  assert.deepEqual(desc, asc);
  assert.deepEqual(desc.a, { rank: 1, tied: 3 });
  assert.deepEqual(desc.d, { rank: 4, tied: 1 });
  assert.deepEqual(asc.e, { rank: 5, tied: 1 });
});
