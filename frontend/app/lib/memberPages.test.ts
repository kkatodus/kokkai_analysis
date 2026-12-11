import { test } from "node:test";
import assert from "node:assert/strict";
import {
  MEMBER_PAGE_CONTACT_EMAIL,
  MEMBER_PAGE_DISCLAIMER,
  MEMBER_PAGE_TOP_NOTICE,
  NDL_CREDIT,
  MEMBER_PAGES_INDEXABLE,
  MEMBER_SUMMARY_BLOCKLIST,
  buildMemberJsonLd,
  buildSitemap,
  currentMemberIds,
  displayName,
  findMember,
  isSummaryBlocked,
  issueDate,
  memberDescription,
  memberLastmod,
  memberPath,
  memberTitle,
  ndlMeetingUrl,
  ndlSpeechUrl,
  parseMemberId,
  recentActivities,
  shouldIndex,
  sourcedSummaries,
} from "./memberPages.ts";
import { MEMBER_COPY, memberIntroCopy } from "./memberPageCopy.ts";
import type { ParliamentMemberData, PersonStanceTopic } from "../types/index.ts";

const MEMBERS = {
  shugiin: {
    reprs: [
      {
        name: "青山  繁晴",
        yomikata: "あおやま  しげはる",
        kaiha: "自民",
        district: "兵庫8",
        person_id: 5064,
        number_of_terms_lower: 1,
        number_of_terms_upper: 2,
        link: "https://www.shugiin.go.jp/internet/itdb_giinprof.nsf/html/profile/004.html",
        period: null,
      },
    ],
  },
  sangiin: {
    reprs: [
      {
        name: "石垣 のりこ [小川 のり子]",
        yomikata: "いしがき のりこ",
        kaiha: "立憲",
        district: "宮城",
        period: "令和13年7月28日",
        link: "https://www.sangiin.go.jp/japanese/joho1/kousei/giin/profile/7019003.htm",
        person_id: 4781,
      },
    ],
  },
} as unknown as ParliamentMemberData;

function topic(over: Partial<PersonStanceTopic>): PersonStanceTopic {
  return {
    topic: "defense",
    topic_en: "Defense",
    topic_jp: "防衛",
    window: {} as PersonStanceTopic["window"],
    n_speeches: 40,
    n_opinions: 44,
    first_speech: "2019-01-01",
    last_speech: "2026-07-16",
    model: "claude-sonnet-5-5",
    prompt_version: "v1",
    summarised_at: "2026-11-11T15:42:47+09:00",
    summaries: ["1. 一つ目\n・補足", "run2", "run3"],
    speech_ids: ["120115007X00320200310_066", "122115007X01620260716_073", "121015254X00320221007_019"],
    ...over,
  };
}

test("displayName strips the bracketed legal name and collapses spaces", () => {
  assert.equal(displayName("石垣 のりこ [小川 のり子]"), "石垣 のりこ");
  assert.equal(displayName("青山  繁晴"), "青山 繁晴");
  assert.equal(displayName("上野 ほたる [上野   蛍]"), "上野 ほたる");
  assert.equal(displayName("蓮舫 [齊藤  蓮舫]"), "蓮舫");
  assert.equal(displayName("森　まさこ［三好 雅子］"), "森 まさこ");
  assert.equal(displayName(null), "");
});

test("title, description and JSON-LD use the display name, never the bracketed legal name", () => {
  const m = findMember(MEMBERS, "4781");
  assert.ok(m);
  assert.equal(m.name, "石垣 のりこ");
  assert.equal(memberTitle(m), "石垣 のりこ（いしがき のりこ）の国会発言・委員会質疑｜KOKKAI DOC");
  const desc = memberDescription(m);
  assert.ok(desc.includes("立憲"), "会派 stays in the description");
  for (const s of [memberTitle(m), desc, buildMemberJsonLd(m, "https://example.test")]) {
    assert.ok(!s.includes("小川"), s);
    assert.ok(!s.includes("[小川"), s);
  }
});

test("findMember matches numeric person_ids and reads both houses", () => {
  const s = findMember(MEMBERS, "5064");
  assert.equal(s?.house, "衆");
  assert.equal(s?.terms, "当選 衆1回・参2回");
  assert.equal(s?.sangiinLink, null);
  const g = findMember(MEMBERS, "4781");
  assert.equal(g?.house, "参");
  assert.equal(g?.terms, "任期満了 令和13年7月28日");
  assert.equal(findMember(MEMBERS, "1"), null);
  assert.deepEqual([...currentMemberIds(MEMBERS)].sort(), ["4781", "5064"]);
});

test("parseMemberId accepts only canonical digit strings", () => {
  assert.equal(parseMemberId("4781"), "4781");
  for (const bad of ["", "abc", "47a", "-1", "4781/x", "04781", "1e3", " 12", "99999999999999999999", undefined, null]) {
    assert.equal(parseMemberId(bad as string), null, String(bad));
  }
  assert.equal(memberPath("4781"), "/members/4781");
});

test("NDL URLs and issue dates", () => {
  assert.equal(ndlSpeechUrl("122205253X00220261120_001"), "https://kokkai.ndl.go.jp/txt/122205253X00220261120/1");
  assert.equal(ndlSpeechUrl("not-an-id"), null);
  assert.equal(ndlMeetingUrl("122205253X00220261120"), "https://kokkai.ndl.go.jp/#/detail?minId=122205253X00220261120");
  assert.equal(issueDate("122205253X00220261120"), "2026-11-20");
  assert.equal(issueDate("122205253X00220261120_001"), "2026-11-20");
  assert.equal(issueDate("bad"), null);
});

test("summaries: run 1, ≥10 opinions, sources newest first, never without speech_ids", () => {
  const out = sourcedSummaries("4781", [
    topic({}),
    topic({ topic: "nuclear", topic_jp: "原発", n_opinions: 9 }),
    topic({ topic: "climate", topic_jp: "気候変動", speech_ids: undefined }),
    topic({ topic: "lgbt", topic_jp: "LGBT", speech_ids: [] }),
    topic({ topic: "empty", topic_jp: "空", summaries: ["", "x", "y"] }),
  ]);
  assert.equal(out.length, 1);
  assert.equal(out[0].topic, "防衛");
  assert.equal(out[0].text, "1. 一つ目\n・補足");
  assert.deepEqual(
    out[0].sources.map((s) => s.date),
    ["2026-07-16", "2022-10-07", "2020-03-10"],
  );
  for (const s of out) assert.ok(s.sources.length >= 1 && s.sources.every((x) => x.url.startsWith("https://kokkai.ndl.go.jp/")));
});

test("MEMBER_SUMMARY_BLOCKLIST hides a summary for that person only", () => {
  assert.deepEqual(MEMBER_SUMMARY_BLOCKLIST, {}, "empty by default");
  const blocklist = { "4781": ["防衛"] };
  const topics = [topic({}), topic({ topic: "economy", topic_jp: "経済対策" })];
  assert.deepEqual(sourcedSummaries("4781", topics, {}).map((s) => s.topic), ["防衛", "経済対策"]);
  assert.deepEqual(sourcedSummaries("4781", topics, blocklist).map((s) => s.topic), ["経済対策"]);
  assert.deepEqual(sourcedSummaries("5064", topics, blocklist).map((s) => s.topic), ["防衛", "経済対策"]);
  assert.equal(isSummaryBlocked("4781", { topic: "defense", topic_jp: "x", topic_en: "y" }, { "4781": ["defense"] }), true);
});

test("recent activities keep only date, meeting, issue_id, start_speech_id; one row per meeting", () => {
  const ex = [
    { date: "2026-07-16", meeting: "農林水産委員会", issue_id: "A20260716", start_speech_id: "A20260716_192", reason: "secret", contribution: "none" },
    { date: "2026-07-16", meeting: "農林水産委員会", issue_id: "A20260716", start_speech_id: "A20260716_073" },
    { date: "2026-10-27", meeting: "内閣委員会", issue_id: "B20261027", start_speech_id: "B20261027_064" },
  ];
  const out = recentActivities(ex, 5);
  assert.deepEqual(out, [
    { date: "2026-10-27", meeting: "内閣委員会", issueId: "B20261027", startSpeechId: "B20261027_064" },
    { date: "2026-07-16", meeting: "農林水産委員会", issueId: "A20260716", startSpeechId: "A20260716_192" },
  ]);
  assert.equal(recentActivities(ex, 1).length, 1);
});

test("JSON-LD has Person and BreadcrumbList and escapes <", () => {
  const m = { ...findMember(MEMBERS, "4781")!, kaiha: "</script><b>" };
  const s = buildMemberJsonLd(m, "https://example.test");
  assert.ok(!s.includes("<"));
  const doc = JSON.parse(s);
  const types = doc["@graph"].map((n: { "@type": string }) => n["@type"]);
  assert.deepEqual(types, ["Person", "BreadcrumbList"]);
  const person = doc["@graph"][0];
  assert.equal(person.name, "石垣 のりこ");
  assert.equal(person.alternateName, "いしがき のりこ");
  assert.equal(person.jobTitle, "参議院議員");
  assert.equal(person.url, "https://example.test/members/4781");
  assert.deepEqual(person.sameAs, ["https://www.sangiin.go.jp/japanese/joho1/kousei/giin/profile/7019003.htm"]);
  assert.equal(person.image, undefined);
});

test("indexing needs the switch and something sourced", () => {
  assert.equal(MEMBER_PAGES_INDEXABLE, false, "ships switched off");
  assert.equal(shouldIndex(3, 5), false);
  assert.equal(shouldIndex(3, 0, true), true);
  assert.equal(shouldIndex(0, 2, true), true);
  assert.equal(shouldIndex(0, 0, true), false);
});

test("memberLastmod is the later of questioner/answerer last, or null", () => {
  assert.equal(memberLastmod({ as_questioner: { last: "2026-10-27" } as never, as_answerer: { last: "2026-07-16" } as never }), "2026-10-27");
  assert.equal(memberLastmod({ as_questioner: null, as_answerer: { last: "2026-07-16" } as never }), "2026-07-16");
  assert.equal(memberLastmod({ as_questioner: { last: null } as never, as_answerer: null }), null);
});

test("sitemap: off = base entries only; on = plus current members with lastmod", () => {
  const base = [1, 2, 3, 4, 5, 6].map((i) => ({ url: `https://example.test/p${i}` }));
  const persons = [
    { person_id: 4781, as_questioner: { last: "2026-10-27" } as never, as_answerer: null },
    { person_id: 5064, as_questioner: { last: "2026-10-27" } as never, as_answerer: { last: "2026-11-02" } as never },
    { person_id: 9999, as_questioner: { last: "2026-10-01" } as never, as_answerer: null }, // not a current member
    { person_id: 1165, as_questioner: null, as_answerer: null },
  ];
  const currentIds = new Set(["4781", "5064", "1165"]);
  const off = buildSitemap(base, { indexable: false, currentIds, persons, siteUrl: "https://example.test" });
  assert.deepEqual(off, base);
  assert.deepEqual(buildSitemap(base, { currentIds, persons }), base, "default follows the switch (off)");
  const on = buildSitemap(base, { indexable: true, currentIds, persons, siteUrl: "https://example.test" });
  assert.equal(on.length, base.length + 3);
  const added = on.slice(base.length);
  assert.deepEqual(
    added.map((e) => [e.url, e.lastModified]),
    [
      ["https://example.test/members/4781", "2026-10-27"],
      ["https://example.test/members/5064", "2026-11-02"],
      ["https://example.test/members/1165", undefined],
    ],
  );
  assert.ok(!("lastModified" in added[2]), "lastmod omitted when unknown");
  assert.deepEqual(buildSitemap(base, { indexable: true, currentIds, persons: null }), base, "aggregate failure → base");
});

test("copy slots: empty by default, a filled slot replaces the template", () => {
  assert.deepEqual(MEMBER_COPY, {});
  assert.equal(memberIntroCopy("4781", "template"), "template");
  assert.equal(memberIntroCopy("4781", "template", { "4781": "  手書き  " }), "手書き");
  assert.equal(memberIntroCopy("4781", "template", { "4781": " " }), "template");
});

test("Legal wording: exact credit, top notice, footer disclaimer and contact", () => {
  assert.equal(NDL_CREDIT, "出典：国立国会図書館『国会会議録検索システム』");
  assert.equal(MEMBER_PAGE_TOP_NOTICE, "掲載内容は議員が国会で述べた発言の要約・抜粋であり、KOKKAI DOCの見解ではありません。");
  assert.equal(MEMBER_PAGE_CONTACT_EMAIL, "kokkai.doc@gmail.com");
  assert.equal(
    MEMBER_PAGE_DISCLAIMER,
    "AI要約は、国立国会図書館『国会会議録検索システム』の発言記録をもとにAIが作成したもので、誤りや省略を含むことがあります。正確な内容は、各要約にリンクした議事録原文でご確認ください。掲載内容は議員が国会で述べた発言の要約・抜粋であり、KOKKAI DOCの見解ではありません。発言中の事実や数値の真偽は、KOKKAI DOCでは検証していません。掲載内容の誤りや削除のご要望は kokkai.doc@gmail.com までご連絡ください。",
  );
});
