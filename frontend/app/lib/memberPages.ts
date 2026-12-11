/**
 * Pure helpers for the indexable member pages at /members/{person_id}.
 * Relative imports only, so `node --test app/lib/memberPages.test.ts` runs without the bundler.
 */
import type {
  ParliamentMemberData,
  PersonStanceTopic,
  QualityExchange,
  QualityPerson,
  SangiinPolitician,
  ShugiinPolitician,
} from "../types/index.ts";
import { SITE_URL } from "./metadata.ts";

/**
 * Off switch (Legal reviews first). While false every member page is `noindex, nofollow`
 * and the sitemap lists only the base pages. Flip to true once Legal has checked every summary.
 */
export const MEMBER_PAGES_INDEXABLE = false;

/**
 * Summaries Legal has asked to hide: person_id → topics (`topic`, `topic_jp` or `topic_en`).
 * The frontend cannot detect long verbatim runs or private individuals' names, so hiding is manual.
 */
export const MEMBER_SUMMARY_BLOCKLIST: Readonly<Record<string, readonly string[]>> = {};

/** A summary is shown only when it rests on at least this many opinion sentences. */
export const MIN_SUMMARY_OPINIONS = 10;
/** Source links shown before the rest fold into <details>. */
export const VISIBLE_SOURCE_LINKS = 10;
/** Recent meetings listed on the page. */
export const RECENT_ACTIVITY_COUNT = 5;

export const NDL_CREDIT = "出典：国立国会図書館『国会会議録検索システム』";
export const NDL_FRESHNESS = "議事録の内容は取得日時点のものです";

/** Correction / takedown contact on member pages (confirmed by Ken 2026-12-03). */
export const MEMBER_PAGE_CONTACT_EMAIL = "kokkai.doc@gmail.com";

/** Notice under the header and badges of every member page (Legal's wording). */
export const MEMBER_PAGE_TOP_NOTICE =
  "掲載内容は議員が国会で述べた発言の要約・抜粋であり、KOKKAI DOCの見解ではありません。";

/** Footer disclaimer (Legal's wording), split around the contact address so the page can link it. */
export const MEMBER_PAGE_DISCLAIMER_BEFORE_EMAIL =
  "AI要約は、国立国会図書館『国会会議録検索システム』の発言記録をもとにAIが作成したもので、誤りや省略を含むことがあります。正確な内容は、各要約にリンクした議事録原文でご確認ください。" +
  MEMBER_PAGE_TOP_NOTICE +
  "発言中の事実や数値の真偽は、KOKKAI DOCでは検証していません。掲載内容の誤りや削除のご要望は ";
export const MEMBER_PAGE_DISCLAIMER_AFTER_EMAIL = " までご連絡ください。";

/** The full footer disclaimer as plain text. */
export const MEMBER_PAGE_DISCLAIMER =
  MEMBER_PAGE_DISCLAIMER_BEFORE_EMAIL + MEMBER_PAGE_CONTACT_EMAIL + MEMBER_PAGE_DISCLAIMER_AFTER_EMAIL;

/** `"4781"` → `"4781"`; anything that is not all digits → null. */
export function parseMemberId(raw: string | null | undefined): string | null {
  if (typeof raw !== "string" || !/^\d+$/.test(raw)) return null;
  return String(Number(raw)) === raw ? raw : null;
}

/** The one place that decides a member's URL, so a later slug change is a redirect, not a rewrite. */
export function memberPath(personId: string | number): string {
  return `/members/${personId}`;
}

/** `"石垣 のりこ [小川 のり子]"` → `"石垣 のりこ"`: drops bracketed legal names and collapses spaces. */
export function displayName(name: string | null | undefined): string {
  return (name ?? "")
    .replace(/[[［][^\]］]*[\]］]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** `"122205253X00220261120_001"` → `https://kokkai.ndl.go.jp/txt/122205253X00220261120/1` (redirects to the speech). */
export function ndlSpeechUrl(speechId: string): string | null {
  const m = /^([0-9A-Za-z]+)_(\d+)$/.exec(speechId);
  if (!m) return null;
  return `https://kokkai.ndl.go.jp/txt/${m[1]}/${Number(m[2])}`;
}

/** The whole meeting's minutes. */
export function ndlMeetingUrl(issueId: string): string {
  return `https://kokkai.ndl.go.jp/#/detail?minId=${encodeURIComponent(issueId)}`;
}

/** An issueID ends in the meeting date: `"…X00220261120"` → `"2026-11-20"`. Accepts a speech ID too. */
export function issueDate(id: string): string | null {
  const issue = id.split("_")[0];
  const m = /(\d{4})(\d{2})(\d{2})$/.exec(issue);
  if (!m) return null;
  const [, y, mo, d] = m;
  if (Number(mo) < 1 || Number(mo) > 12 || Number(d) < 1 || Number(d) > 31) return null;
  return `${y}-${mo}-${d}`;
}

/** `"2026-11-20"` → `"2026年11月20日"`. */
export function formatDateJa(date: string | null | undefined): string {
  const m = date ? /^(\d{4})-(\d{2})-(\d{2})/.exec(date) : null;
  if (!m) return "";
  return `${Number(m[1])}年${Number(m[2])}月${Number(m[3])}日`;
}

// --- members ---

export type House = "衆" | "参";

export interface MemberProfile {
  personId: string;
  house: House;
  name: string;
  yomi: string;
  kaiha: string;
  district: string;
  /** 衆: 当選回数; 参: 任期満了 */
  terms: string | null;
  /** official 参議院 profile (sameAs) */
  sangiinLink: string | null;
}

function termsOfShugiin(m: ShugiinPolitician): string | null {
  const lower = Number(m.number_of_terms_lower) || 0;
  const upper = Number(m.number_of_terms_upper) || 0;
  if (!lower && !upper) return null;
  return upper ? `当選 衆${lower}回・参${upper}回` : `当選 ${lower}回`;
}

/** The current member with this person_id (the data stores it as a number or string), or null. */
export function findMember(data: ParliamentMemberData, personId: string): MemberProfile | null {
  const same = (v: unknown) => v !== null && v !== undefined && v !== "" && String(v) === personId;
  const s = data.shugiin?.reprs?.find((m) => same(m.person_id));
  if (s) {
    return {
      personId,
      house: "衆",
      name: displayName(s.name),
      yomi: displayName(s.yomikata),
      kaiha: (s.kaiha ?? "").trim(),
      district: (s.district ?? "").trim(),
      terms: termsOfShugiin(s),
      sangiinLink: null,
    };
  }
  const g: SangiinPolitician | undefined = data.sangiin?.reprs?.find((m) => same(m.person_id));
  if (g) {
    return {
      personId,
      house: "参",
      name: displayName(g.name),
      yomi: displayName(g.yomikata),
      kaiha: (g.kaiha ?? "").trim(),
      district: (g.district ?? "").trim(),
      terms: g.period ? `任期満了 ${g.period}` : null,
      sangiinLink: g.link && /^https:\/\/www\.sangiin\.go\.jp\//.test(g.link) ? g.link : null,
    };
  }
  return null;
}

/** Every current member's person_id as a string. */
export function currentMemberIds(data: ParliamentMemberData): Set<string> {
  const ids = new Set<string>();
  for (const m of [...(data.shugiin?.reprs ?? []), ...(data.sangiin?.reprs ?? [])]) {
    if (m.person_id !== null && m.person_id !== undefined && String(m.person_id) !== "") ids.add(String(m.person_id));
  }
  return ids;
}

export function houseName(h: House): string {
  return h === "衆" ? "衆議院" : "参議院";
}

export function jobTitle(h: House): string {
  return `${houseName(h)}議員`;
}

// --- copy ---

export function memberTitle(m: MemberProfile): string {
  return m.yomi ? `${m.name}（${m.yomi}）の国会発言・委員会質疑｜KOKKAI DOC` : `${m.name}の国会発言・委員会質疑｜KOKKAI DOC`;
}

function whoLine(m: MemberProfile): string {
  const parts = [m.kaiha, `${houseName(m.house)}${m.district ? `・${m.district}` : ""}`].filter(Boolean);
  return `${m.name}（${parts.join("・")}）`;
}

export function memberDescription(m: MemberProfile): string {
  return `${whoLine(m)}の国会での発言を論点ごとにAIで要約し、委員会での質疑とあわせて国会会議録へのリンク付きで紹介します。${NDL_CREDIT}。`;
}

/** Default intro under the h1; a COPY SLOT in memberPageCopy.ts replaces it. */
export function memberIntro(m: MemberProfile): string {
  return `${whoLine(m)}が国会で何を話してきたかを、国会会議録をもとにまとめたページです。AIによる要約には、もとになった発言の議事録へのリンクを付けています。`;
}

// --- summaries ---

export function isSummaryBlocked(
  personId: string,
  topic: Pick<PersonStanceTopic, "topic" | "topic_jp" | "topic_en">,
  blocklist: Readonly<Record<string, readonly string[]>> = MEMBER_SUMMARY_BLOCKLIST,
): boolean {
  const blocked = blocklist[personId];
  if (!blocked?.length) return false;
  return [topic.topic, topic.topic_jp, topic.topic_en].some((t) => !!t && blocked.includes(t));
}

export interface SourceLink {
  speechId: string;
  url: string;
  date: string | null;
}

export interface SourcedSummary {
  topic: string;
  model: string | null;
  summarisedAt: string | null;
  /** run 1 */
  text: string;
  /** newest first */
  sources: SourceLink[];
}

/**
 * Summaries the page may show: run 1, on at least MIN_SUMMARY_OPINIONS opinions, with source speeches,
 * not on the blocklist. A summary without a source link is never returned.
 */
export function sourcedSummaries(
  personId: string,
  topics: PersonStanceTopic[],
  blocklist: Readonly<Record<string, readonly string[]>> = MEMBER_SUMMARY_BLOCKLIST,
): SourcedSummary[] {
  const out: SourcedSummary[] = [];
  for (const t of topics) {
    if ((t.n_opinions ?? 0) < MIN_SUMMARY_OPINIONS) continue;
    const text = (t.summaries?.[0] ?? "").trim();
    if (!text) continue;
    if (isSummaryBlocked(personId, t, blocklist)) continue;
    const sources = [...new Set(t.speech_ids ?? [])]
      .sort((a, b) => (a < b ? 1 : a > b ? -1 : 0))
      .map((id) => ({ speechId: id, url: ndlSpeechUrl(id), date: issueDate(id) }))
      .filter((s): s is SourceLink => s.url !== null)
      // newest meeting first; the ID's own order breaks ties
      .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
    if (!sources.length) continue;
    out.push({ topic: t.topic_jp || t.topic, model: t.model, summarisedAt: t.summarised_at, text, sources });
  }
  return out;
}

// --- recent activity ---

/** Only these four fields ever leave the quality file (no labels, reasons or issues). */
export interface Activity {
  date: string;
  meeting: string | null;
  issueId: string;
  startSpeechId: string;
}

/** Newest meetings first, one row per meeting. */
export function recentActivities(
  exchanges: Pick<QualityExchange, "date" | "meeting" | "issue_id" | "start_speech_id">[],
  n = RECENT_ACTIVITY_COUNT,
): Activity[] {
  const seen = new Set<string>();
  const out: Activity[] = [];
  const sorted = [...exchanges].sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
  for (const e of sorted) {
    if (!e.issue_id || !e.start_speech_id || seen.has(e.issue_id)) continue;
    seen.add(e.issue_id);
    out.push({ date: e.date, meeting: e.meeting ?? null, issueId: e.issue_id, startSpeechId: e.start_speech_id });
    if (out.length >= n) break;
  }
  return out;
}

// --- indexing ---

/** Index only when the switch is on and the page has something sourced to show. */
export function shouldIndex(nSummaries: number, nActivities: number, indexable: boolean = MEMBER_PAGES_INDEXABLE): boolean {
  return indexable && (nSummaries > 0 || nActivities > 0);
}

/** JSON-LD for a member page: Person + BreadcrumbList. `<` is escaped so the string is safe inside <script>. */
export function buildMemberJsonLd(m: MemberProfile, siteUrl: string = SITE_URL): string {
  const url = `${siteUrl}${memberPath(m.personId)}`;
  const person: Record<string, unknown> = {
    "@type": "Person",
    "@id": `${url}#person`,
    name: m.name,
    jobTitle: jobTitle(m.house),
    url,
  };
  if (m.yomi) person.alternateName = m.yomi;
  if (m.kaiha) person.affiliation = { "@type": "Organization", name: m.kaiha };
  if (m.sangiinLink) person.sameAs = [m.sangiinLink];
  const doc = {
    "@context": "https://schema.org",
    "@graph": [
      person,
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "KOKKAI DOC", item: `${siteUrl}/` },
          { "@type": "ListItem", position: 2, name: m.name, item: url },
        ],
      },
    ],
  };
  return JSON.stringify(doc).replace(/</g, "\\u003c");
}

/** A member's last labelled exchange, as questioner or answerer. Null when neither has a date. */
export function memberLastmod(p: Pick<QualityPerson, "as_questioner" | "as_answerer">): string | null {
  const dates = [p.as_questioner?.last, p.as_answerer?.last].filter((d): d is string => !!d);
  if (!dates.length) return null;
  return dates.reduce((a, b) => (b > a ? b : a));
}

export interface SitemapEntry {
  url: string;
  lastModified?: string | Date;
  changeFrequency?: "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never";
  priority?: number;
}

/**
 * Switch off → `base` unchanged. On → plus every current member found in the quality aggregate,
 * with lastmod from their last exchange (omitted when unknown, never "now").
 */
export function buildSitemap(
  base: SitemapEntry[],
  opts: {
    indexable?: boolean;
    currentIds?: Set<string> | null;
    persons?: Pick<QualityPerson, "person_id" | "as_questioner" | "as_answerer">[] | null;
    siteUrl?: string;
  } = {},
): SitemapEntry[] {
  const { indexable = MEMBER_PAGES_INDEXABLE, currentIds, persons, siteUrl = SITE_URL } = opts;
  if (!indexable || !currentIds || !persons) return base;
  const out = [...base];
  const added = new Set<string>();
  for (const p of persons) {
    const id = String(p.person_id);
    if (!currentIds.has(id) || added.has(id)) continue;
    added.add(id);
    const lastmod = memberLastmod(p);
    const entry: SitemapEntry = { url: `${siteUrl}${memberPath(id)}`, changeFrequency: "weekly", priority: 0.6 };
    if (lastmod) entry.lastModified = lastmod;
    out.push(entry);
  }
  return out;
}
