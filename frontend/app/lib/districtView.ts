/**
 * Server-side selection for /district: from the full member lists, ideology file and quality aggregate,
 * keep only the members of one prefecture / 小選挙区 and the few numbers their cards show.
 * The full ideology file (~MBs) and aggregate (~1.5 MB) never reach the client.
 */
import type { IdeologyData, ParliamentMemberData, QualityAggregate, QualityPerson } from "@/app/types";
import { personPositions, type SubTopicPosition } from "@/app/lib/stances";
import { issueTotal } from "@/app/lib/quality";
import {
  SANGIIN_NATIONAL,
  blockDistrictOf,
  compareYomi,
  normalizeKu,
  normalizePref,
  parseKu,
  sangiinPrefs,
  tidyName,
  PREF_TO_BLOCK,
  type Prefecture,
} from "@/app/lib/district";

/** One sub-topic axis; cut / band / n are the same for every person on it. */
export interface DistrictSubTopic {
  key: string;
  topicJp: string;
  label: string;
  pro: string;
  con: string;
  cut: number;
  band: [number, number] | null;
  n: number;
}

/** [percentile, bar, sideShare, side] with side 0 = uncalibrated, 1 = pro, 2 = con, 3 = neutral. */
export type CompactPosition = [number, number, number, 0 | 1 | 2 | 3];

/** The numbers DetailPane's 質問と答弁の評価 row shows, nothing more. */
export interface DistrictQuality {
  qn: number;
  contribution: { substantive: number; limited: number; none: number } | null;
  flaggedAny: number;
  an: number;
  evasive: number;
  newInformation: number;
  commitment: number;
}

export interface DistrictMember {
  id: number;
  name: string;
  yomi: string;
  party: string;
  seat: string;
  quality: DistrictQuality | null;
  /** sub-topic key → position; absent when the person is not plotted on that axis */
  pos: Record<string, CompactPosition>;
}

export interface DistrictSection {
  title: string;
  members: DistrictMember[];
}

export type DistrictStatus = "none" | "ok" | "badPref" | "badKu" | "error";

export interface DistrictView {
  status: DistrictStatus;
  /** raw query text, echoed in the empty message for a bad value */
  query: { pref: string | null; ku: string | null };
  pref: Prefecture | null;
  ku: string | null;
  kuOptions: string[];
  subTopics: DistrictSubTopic[];
  /** the 論点 shown first: the one most of the area's members (全国比例 aside) are plotted on */
  defaultSubTopic: string | null;
  ideologyMissing: boolean;
  qualityMissing: boolean;
  smd: DistrictSection | null;
  block: DistrictSection | null;
  sangiin: DistrictSection | null;
  national: DistrictSection | null;
}

const SIDE_CODE = { pro: 1, con: 2, neutral: 3 } as const;
const r4 = (x: number) => Math.round(x * 10000) / 10000;

function subTopicKey(topic: string, sub: string) {
  return `${topic}/${sub}`;
}

function qualityOf(p: QualityPerson | undefined): DistrictQuality | null {
  const q = p?.as_questioner;
  const a = p?.as_answerer;
  if (!q?.n && !a?.n) return null;
  return {
    qn: q?.n ?? 0,
    contribution: q?.contribution
      ? { substantive: q.contribution.substantive ?? 0, limited: q.contribution.limited ?? 0, none: q.contribution.none ?? 0 }
      : null,
    flaggedAny: q?.flagged?.any ?? 0,
    an: a?.n ?? 0,
    evasive: issueTotal(a?.issues?.evasive),
    newInformation: a?.outcomes?.new_information ?? 0,
    commitment: a?.outcomes?.commitment ?? 0,
  };
}

export function emptyView(query: DistrictView["query"], status: DistrictStatus = "none"): DistrictView {
  return {
    status,
    query,
    pref: null,
    ku: null,
    kuOptions: [],
    subTopics: [],
    defaultSubTopic: null,
    ideologyMissing: false,
    qualityMissing: false,
    smd: null,
    block: null,
    sangiin: null,
    national: null,
  };
}

/** 小選挙区 of a prefecture that have a sitting member, in number order. */
function kuOptionsOf(members: ParliamentMemberData, pref: Prefecture): string[] {
  const nums = new Set<number>();
  for (const r of members.shugiin.reprs) {
    const k = parseKu(r.district ?? "");
    if (k && k.pref === pref) nums.add(k.num);
  }
  return [...nums].sort((a, b) => a - b).map((n) => `${pref}${n}`);
}

export function buildDistrictView(
  query: DistrictView["query"],
  members: ParliamentMemberData,
  ideology: IdeologyData | null,
  aggregate: QualityAggregate | null,
): DistrictView {
  // ?ku= wins over ?pref= (the prefecture is read off the 小選挙区 name).
  let pref: Prefecture | null = null;
  let ku: string | null = null;
  if (query.ku) {
    ku = normalizeKu(query.ku);
    const parsed = ku ? parseKu(ku) : null;
    if (!parsed) return emptyView(query, "badKu");
    pref = parsed.pref;
  } else {
    pref = normalizePref(query.pref);
    if (!pref) return emptyView(query, "badPref");
  }

  const kuOptions = kuOptionsOf(members, pref);
  if (ku && !kuOptions.includes(ku)) return { ...emptyView(query, "badKu"), pref, kuOptions };

  const qualityById = new Map<number, QualityPerson>();
  for (const p of aggregate?.persons ?? []) qualityById.set(Number(p.person_id), p);

  // Sub-topic metadata straight from the ideology file, in its order.
  const subTopics: DistrictSubTopic[] = [];
  const metaByKey = new Map<string, DistrictSubTopic>();
  for (const t of ideology?.data ?? []) {
    for (const s of t.sub_topics) {
      const m: DistrictSubTopic = {
        key: subTopicKey(t.topic, s.sub_topic),
        topicJp: t.topic_jp ?? t.topic,
        label: s.sub_topic_jp ?? s.sub_topic,
        pro: s.axis?.pro ?? "賛成",
        con: s.axis?.con ?? "反対",
        cut: 0.5,
        band: null,
        n: 0,
      };
      subTopics.push(m);
      metaByKey.set(m.key, m);
    }
  }

  const toMember = (r: { name: string; yomikata: string; kaiha: string; person_id: string | number }, seat: string): DistrictMember => {
    const id = Number(r.person_id);
    const pos: Record<string, CompactPosition> = {};
    if (ideology && Number.isFinite(id)) {
      // Same computation as the 立場 tab (PersonStancePanel → personPositions), so the bars match /app.
      for (const [topic, rows] of personPositions(ideology, id)) {
        for (const p of rows as SubTopicPosition[]) {
          const key = subTopicKey(topic, p.subTopic);
          const meta = metaByKey.get(key);
          if (meta) {
            meta.cut = p.cut;
            meta.band = p.band;
            meta.n = p.n;
          }
          pos[key] = [r4(p.percentile), r4(p.bar), r4(p.sideShare), p.side ? SIDE_CODE[p.side] : 0];
        }
      }
    }
    return {
      id,
      name: tidyName(r.name ?? ""),
      yomi: (r.yomikata ?? "").trim(),
      party: r.kaiha ?? "",
      seat,
      quality: qualityOf(qualityById.get(id)),
      pos,
    };
  };

  const sortMembers = (xs: DistrictMember[]) => xs.sort(compareYomi);
  const term = (period: string | null | undefined) => (period ? `（任期 ${period}まで）` : "");

  const shu = members.shugiin.reprs;
  const san = members.sangiin.reprs;
  const blockDistrict = blockDistrictOf(pref);
  const block = PREF_TO_BLOCK[pref];

  const smd = ku
    ? { title: `衆議院 小選挙区（${ku}区）`, members: sortMembers(shu.filter((r) => r.district === ku).map((r) => toMember(r, `${ku}区`))) }
    : null;
  const blockSection = {
    title: `衆議院 比例代表（${block}ブロック）`,
    members: sortMembers(shu.filter((r) => r.district === blockDistrict).map((r) => toMember(r, `比例 ${block}`))),
  };
  const sangiinDistricts = new Set(san.map((r) => r.district).filter((d) => d !== SANGIIN_NATIONAL && sangiinPrefs(d).includes(pref)));
  const sangiinName = [...sangiinDistricts].join("、") || pref;
  const sangiin = {
    title: `参議院 選挙区（${sangiinName}）`,
    members: sortMembers(
      san.filter((r) => sangiinDistricts.has(r.district)).map((r) => toMember(r, `参 ${r.district}${term(r.period)}`)),
    ),
  };
  const national = {
    title: "参議院 全国比例",
    members: sortMembers(
      san.filter((r) => r.district === SANGIIN_NATIONAL).map((r) => toMember(r, `参 比例${term(r.period)}`)),
    ),
  };

  const coverage = new Map<string, number>();
  for (const m of [...(smd?.members ?? []), ...blockSection.members, ...sangiin.members]) {
    for (const k of Object.keys(m.pos)) coverage.set(k, (coverage.get(k) ?? 0) + 1);
  }
  let defaultSubTopic: string | null = subTopics[0]?.key ?? null;
  for (const s of subTopics) if ((coverage.get(s.key) ?? 0) > (coverage.get(defaultSubTopic ?? "") ?? 0)) defaultSubTopic = s.key;

  return {
    status: "ok",
    query,
    pref,
    ku,
    kuOptions,
    subTopics,
    defaultSubTopic,
    ideologyMissing: !ideology,
    qualityMissing: !aggregate,
    smd,
    block: blockSection,
    sangiin,
    national,
  };
}
