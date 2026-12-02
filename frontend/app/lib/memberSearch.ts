/**
 * Home-page member search (mobile-guidance spec §1–2): the compact index shipped to `/`, query matching and
 * the random example chips.
 *
 * Data (Ken Q1): names for everyone come from the all-member table; 院・会派・選挙区 only for sitting members,
 * joined by person_id from the live member lists. election_signature (a SHA-256) is never shipped or searched.
 * No path aliases here so `node --test` can load this file.
 */
import type { AllParliamentMemberTableData, ParliamentMemberData } from "@/app/types";
import { canonicalParty } from "./config/parties.ts";
import { normalizeKu, normalizePref, parseKu, sangiinPrefs, tidyName } from "./district.ts";

export type HouseShort = "衆" | "参";

/** One row as shipped to the client: former members carry only id, name and kana. */
export type HomeIndexRow = [id: string, name: string, kana: string] | [id: string, name: string, kana: string, house: HouseShort, party: string, district: string];

/** What `/` passes to the client: the rows packed as one TSV string (fewer bytes in the RSC payload than JSON arrays). */
export type HomeIndex = { ok: true; tsv: string } | { ok: false };

export interface HomeMember {
  id: string;
  name: string;
  kana: string;
  /** Sitting member: house, party (canonicalParty of kaiha) and district are set. */
  current: boolean;
  house?: HouseShort;
  party?: string;
  district?: string;
}

/** Server side: the all-member table joined with the sitting members, in the compact shape above. */
export function buildHomeIndex(table: AllParliamentMemberTableData[], members: ParliamentMemberData | null): HomeIndexRow[] {
  const current = new Map<string, { house: HouseShort; party: string; district: string; name: string; kana: string }>();
  const add = (house: HouseShort, reprs: { person_id: string | number | null; kaiha: string; district: string; name: string; yomikata: string }[]) => {
    for (const r of reprs ?? []) {
      if (r.person_id === null || r.person_id === undefined || r.person_id === "") continue;
      current.set(String(r.person_id), {
        house,
        party: canonicalParty((r.kaiha ?? "").trim()),
        district: (r.district ?? "").trim(),
        name: tidyName(r.name ?? ""),
        kana: (r.yomikata ?? "").replace(/[\s　]+/g, ""),
      });
    }
  };
  if (members) {
    add("衆", members.shugiin?.reprs ?? []);
    add("参", members.sangiin?.reprs ?? []);
  }

  const rows: HomeIndexRow[] = [];
  const seen = new Set<string>();
  for (const t of table) {
    const id = String(t.person_id ?? "").trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const name = tidyName(t.name_kanji ?? "");
    const kana = (t.name_kana ?? "").replace(/[\s　]+/g, "");
    const c = current.get(id);
    rows.push(c ? [id, name || c.name, kana || c.kana, c.house, c.party, c.district] : [id, name, kana]);
  }
  // a sitting member missing from the all-member table is still findable
  for (const [id, c] of current) {
    if (!seen.has(id)) rows.push([id, c.name, c.kana, c.house, c.party, c.district]);
  }
  return rows;
}

/** Rows → `id\tname\tkana[\thouse\tparty\tdistrict]` lines. Tabs and newlines never occur in the fields. */
export function encodeIndex(rows: HomeIndexRow[]): string {
  return rows.map((r) => r.map((f) => f.replace(/[\t\n]/g, " ")).join("\t")).join("\n");
}

export function decodeIndex(tsv: string): HomeMember[] {
  if (!tsv) return [];
  return tsv.split("\n").map((line) => decodeRow(line.split("\t") as HomeIndexRow));
}

export function decodeRow(row: HomeIndexRow): HomeMember {
  if (row.length === 6) {
    const [id, name, kana, house, party, district] = row;
    return { id, name, kana, current: true, house, party, district };
  }
  const [id, name, kana] = row;
  return { id, name, kana, current: false };
}

/** 空白除去・全角半角 (NFKC)・lower case. */
export function normalizeQuery(raw: string): string {
  return raw.normalize("NFKC").replace(/\s+/g, "").toLowerCase();
}

/** Match tier: 0 = 完全一致 (name, kana, district or prefecture), 1 = 前方一致, 2 = 部分一致, null = no match. */
export function matchTier(m: HomeMember, rawQuery: string): 0 | 1 | 2 | null {
  const q = normalizeQuery(rawQuery);
  if (!q) return null;
  let tier: 0 | 1 | 2 | null = null;
  const better = (t: 0 | 1 | 2) => {
    if (tier === null || t < tier) tier = t;
  };

  for (const field of [m.name, m.kana]) {
    const f = normalizeQuery(field);
    if (!f) continue;
    if (f === q) better(0);
    else if (f.startsWith(q)) better(1);
    else if (f.includes(q)) better(2);
  }

  // 選挙区 / 都道府県: sitting members only, exact (東京1 never matches 東京10). 末尾「区」 is dropped.
  if (m.current && m.district) {
    const ku = normalizeKu(q);
    if (ku && m.house === "衆" && m.district === ku) better(0);
    const pref = normalizePref(q.replace(/区$/, ""));
    if (pref) {
      if (m.house === "衆" && parseKu(m.district)?.pref === pref) better(0);
      if (m.house === "参" && sangiinPrefs(m.district).includes(pref)) better(0);
    }
  }
  return tier;
}

export const SEARCH_LIMIT = 6;

/** Best matches first (完全・前方 > 部分, then 現職 > 元議員, then reading), at most `limit`. */
export function searchMembers(members: HomeMember[], rawQuery: string, limit = SEARCH_LIMIT): { items: HomeMember[]; total: number } {
  if (!normalizeQuery(rawQuery)) return { items: [], total: 0 };
  const hits: { m: HomeMember; tier: number }[] = [];
  for (const m of members) {
    const tier = matchTier(m, rawQuery);
    if (tier !== null) hits.push({ m, tier: tier === 2 ? 1 : 0 });
  }
  hits.sort(
    (a, b) =>
      a.tier - b.tier ||
      Number(b.m.current) - Number(a.m.current) ||
      a.m.kana.localeCompare(b.m.kana, "ja") ||
      a.m.name.localeCompare(b.m.name, "ja"),
  );
  return { items: hits.slice(0, limit).map((h) => h.m), total: hits.length };
}

/** Up to `n` random sitting members whose parties all differ (example chips, §2). */
export function pickExampleMembers(members: HomeMember[], rand: () => number = Math.random, n = 3): HomeMember[] {
  const pool = members.filter((m) => m.current && m.party);
  // Fisher–Yates on a copy
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const out: HomeMember[] = [];
  const parties = new Set<string>();
  for (const m of pool) {
    const p = canonicalParty(m.party ?? "");
    if (parties.has(p)) continue;
    parties.add(p);
    out.push(m);
    if (out.length === n) break;
  }
  return out;
}

/** Display text for a row's second line: 会派・衆/参・選挙区, or 以前の議員. */
export function memberMeta(m: HomeMember): string {
  if (!m.current) return "以前の議員";
  return [m.party, m.house === "衆" ? "衆議院" : m.house === "参" ? "参議院" : null, m.district].filter(Boolean).join("・");
}
