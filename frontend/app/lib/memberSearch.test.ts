import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildHomeIndex,
  decodeIndex,
  decodeRow,
  encodeIndex,
  matchTier,
  memberMeta,
  normalizeQuery,
  pickExampleMembers,
  searchMembers,
  type HomeMember,
} from "./memberSearch.ts";
import { dashboardSearchHref, memberHref } from "./memberHref.ts";

const table = [
  { person_id: "1", name_kanji: "玉木雄一郎", name_kana: "たまきゆういちろう", election_signature: "8ade9fa3" },
  { person_id: "2", name_kanji: "東京 一郎", name_kana: "とうきょういちろう", election_signature: "x" },
  { person_id: "3", name_kanji: "十区太郎", name_kana: "じっくたろう", election_signature: "x" },
  { person_id: "4", name_kanji: "玉置次郎", name_kana: "たまおきじろう", election_signature: "x" },
  { person_id: "5", name_kanji: "大玉木花", name_kana: "おおたまきはな", election_signature: "x" },
  { person_id: "6", name_kanji: "参院花子", name_kana: "さんいんはなこ", election_signature: "x" },
  { person_id: "7", name_kanji: "合区三郎", name_kana: "ごうくさぶろう", election_signature: "x" },
  { person_id: "8", name_kanji: "比例四郎", name_kana: "ひれいしろう", election_signature: "x" },
  { person_id: "9", name_kanji: "民主五郎", name_kana: "みんしゅごろう", election_signature: "x" },
];

const members = {
  shugiin: {
    reprs: [
      { name: "玉木  雄一郎", yomikata: "たまき  ゆういちろう", kaiha: "国民", district: "香川2", person_id: 1, number_of_terms_lower: "1", number_of_terms_upper: "0" },
      { name: "十区  太郎", yomikata: "じっく たろう", kaiha: "自民", district: "東京10", person_id: 3, number_of_terms_lower: "1", number_of_terms_upper: "0" },
      { name: "比例  四郎", yomikata: "ひれい しろう", kaiha: "公明", district: "（比）四国", person_id: 8, number_of_terms_lower: "1", number_of_terms_upper: "0" },
      { name: "新人  六郎", yomikata: "しんじん ろくろう", kaiha: "立憲", district: "東京1", person_id: 99, number_of_terms_lower: "1", number_of_terms_upper: "0" },
    ],
  },
  sangiin: {
    reprs: [
      { name: "参院  花子", yomikata: "さんいん はなこ", kaiha: "自民", district: "香川", person_id: 6, period: "", link: "" },
      { name: "合区  三郎", yomikata: "ごうく さぶろう", kaiha: "無所属", district: "徳島・高知", person_id: 7, period: "", link: "" },
      { name: "民主  五郎", yomikata: "みんしゅ ごろう", kaiha: "民主", district: "比例", person_id: 9, period: "", link: "" },
    ],
  },
} as never;

const index = buildHomeIndex(table, members).map(decodeRow);
const byId = (id: string) => index.find((m) => m.id === id)!;
const ids = (q: string) => searchMembers(index, q).items.map((m) => m.id);

test("normalisation: spaces, full-width, case", () => {
  assert.equal(normalizeQuery(" 香川　２ "), "香川2");
  assert.equal(normalizeQuery("ＡＢＣ"), "abc");
});

test("sitting members are joined by person_id; former members carry no house/party/district", () => {
  assert.deepEqual(byId("1"), { id: "1", name: "玉木雄一郎", kana: "たまきゆういちろう", current: true, house: "衆", party: "国民", district: "香川2" });
  assert.deepEqual(byId("2"), { id: "2", name: "東京 一郎", kana: "とうきょういちろう", current: false });
  // 会派 goes through canonicalParty (民主 → 国民)
  assert.equal(byId("9").party, "国民");
  // a sitting member missing from the all-member table is still in the index
  assert.equal(byId("99").name, "新人 六郎");
  assert.equal(index.length, 10);
  // election_signature is never shipped
  assert.ok(!JSON.stringify(buildHomeIndex(table, members)).includes("8ade9fa3"));
});

test("TSV packing round-trips", () => {
  assert.deepEqual(decodeIndex(encodeIndex(buildHomeIndex(table, members))), index);
  assert.deepEqual(decodeIndex(""), []);
});

test("names match by kanji or kana, partial, from one character", () => {
  assert.deepEqual(ids("玉木").slice(0, 1), ["1"]);
  assert.ok(ids("玉").includes("4"));
  assert.ok(ids("たまき").includes("1"));
  assert.deepEqual(ids("ゆういちろう"), ["1"]);
});

test("district: 香川2 = 香川2区 = 香川２区; 東京1 never matches 東京10", () => {
  assert.deepEqual(ids("香川2"), ["1"]);
  assert.deepEqual(ids("香川2区"), ["1"]);
  assert.deepEqual(ids("香川２区"), ["1"]);
  assert.deepEqual(ids("東京1"), ["99"]);
  assert.deepEqual(ids("東京1区"), ["99"]);
  assert.deepEqual(ids("東京10"), ["3"]);
});

test("prefecture matches 小選挙区 and 参議院 選挙区 (合区 included), not 比例", () => {
  assert.deepEqual(new Set(ids("香川")), new Set(["1", "6"]));
  assert.deepEqual(new Set(ids("香川県")), new Set(["1", "6"]));
  assert.deepEqual(ids("高知"), ["7"]);
  assert.deepEqual(ids("徳島県"), ["7"]);
  // 東京都 hits the 東京 小選挙区 members only (no name contains 東京都)
  assert.deepEqual(new Set(ids("東京都")), new Set(["99", "3"]));
  assert.equal(matchTier(byId("8"), "四国"), null);
});

test("postal codes and municipalities not in a district name do not match", () => {
  assert.deepEqual(ids("760-0023"), []);
  assert.deepEqual(ids("7600023"), []);
  assert.deepEqual(ids("高松市"), []);
  assert.deepEqual(ids("千代田区"), []);
});

test("ranking: exact/prefix above partial, sitting above former; at most 6", () => {
  // 玉木雄一郎 (prefix, sitting) and 玉置 (no) / 大玉木花 (partial, former)
  assert.deepEqual(ids("玉木"), ["1", "5"]);
  const many: HomeMember[] = Array.from({ length: 10 }, (_, i) => ({ id: String(i), name: `山田${i}`, kana: `やまだ${i}`, current: i % 2 === 0 }));
  const r = searchMembers(many, "山田");
  assert.equal(r.items.length, 6);
  assert.equal(r.total, 10);
  assert.ok(r.items.slice(0, 5).every((m) => m.current));
  assert.deepEqual(searchMembers(many, "  "), { items: [], total: 0 });
});

test("example chips: sitting members only, every party different", () => {
  for (let seed = 1; seed < 200; seed++) {
    let s = seed;
    const rand = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
    const picks = pickExampleMembers(index, rand);
    assert.equal(picks.length, 3);
    assert.ok(picks.every((m) => m.current));
    assert.equal(new Set(picks.map((m) => m.party)).size, 3);
  }
  // 国民 (玉木) and 民主→国民 (五郎) never both appear
  assert.deepEqual(pickExampleMembers([byId("1"), byId("9")], Math.random).length, 1);
  assert.deepEqual(pickExampleMembers([byId("2")], Math.random), []);
});

test("row meta: 会派・院・選挙区 for sitting, 以前の議員 for former", () => {
  assert.equal(memberMeta(byId("1")), "国民・衆議院・香川2");
  assert.equal(memberMeta(byId("2")), "以前の議員");
});

test("memberHref points at the dashboard's DetailPane", () => {
  assert.equal(memberHref("3158"), "/app?person_id=3158");
  assert.equal(memberHref(1165), "/app?person_id=1165");
});

test("dashboardSearchHref carries the home query into /app?q=", () => {
  assert.equal(dashboardSearchHref("香川2"), "/app?q=%E9%A6%99%E5%B7%9D2");
  assert.equal(dashboardSearchHref("  玉木 "), "/app?q=%E7%8E%89%E6%9C%A8");
  assert.equal(dashboardSearchHref("a&b=c"), "/app?q=a%26b%3Dc");
  assert.equal(dashboardSearchHref("   "), "/app");
});
