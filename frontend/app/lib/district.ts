/**
 * Helpers for /district: prefecture → 小選挙区 / 比例ブロック / 参議院選挙区 lookups on the live member lists.
 *
 * District strings as served by /parliamentMember (checked 2026-12-02):
 * - 衆議院 小選挙区: `東京1`, `北海道12` (289 values, no 区, prefecture without 都/府/県)
 * - 衆議院 比例: `（比）近畿` (full-width brackets, 11 blocks)
 * - 参議院 選挙区: `東京`, `鳥取・島根`, `徳島・高知` (合区 joined by ・); 全国比例: `比例`
 * All matching is exact: `東京1` must never match `東京10`.
 * No path aliases here so `node --test` can load this file.
 */

/** 47 prefectures in JIS code order, spelled as the member lists spell them. */
export const PREFECTURES = [
  "北海道", "青森", "岩手", "宮城", "秋田", "山形", "福島",
  "茨城", "栃木", "群馬", "埼玉", "千葉", "東京", "神奈川",
  "新潟", "富山", "石川", "福井", "山梨", "長野",
  "岐阜", "静岡", "愛知", "三重",
  "滋賀", "京都", "大阪", "兵庫", "奈良", "和歌山",
  "鳥取", "島根", "岡山", "広島", "山口",
  "徳島", "香川", "愛媛", "高知",
  "福岡", "佐賀", "長崎", "熊本", "大分", "宮崎", "鹿児島", "沖縄",
] as const;

export type Prefecture = (typeof PREFECTURES)[number];

/** 衆議院 比例代表ブロック (公職選挙法 別表第二), keyed by prefecture. */
export const PREF_TO_BLOCK: Record<Prefecture, string> = {
  北海道: "北海道",
  青森: "東北", 岩手: "東北", 宮城: "東北", 秋田: "東北", 山形: "東北", 福島: "東北",
  茨城: "北関東", 栃木: "北関東", 群馬: "北関東", 埼玉: "北関東",
  千葉: "南関東", 神奈川: "南関東", 山梨: "南関東",
  東京: "東京",
  新潟: "北陸信越", 富山: "北陸信越", 石川: "北陸信越", 福井: "北陸信越", 長野: "北陸信越",
  岐阜: "東海", 静岡: "東海", 愛知: "東海", 三重: "東海",
  滋賀: "近畿", 京都: "近畿", 大阪: "近畿", 兵庫: "近畿", 奈良: "近畿", 和歌山: "近畿",
  鳥取: "中国", 島根: "中国", 岡山: "中国", 広島: "中国", 山口: "中国",
  徳島: "四国", 香川: "四国", 愛媛: "四国", 高知: "四国",
  福岡: "九州", 佐賀: "九州", 長崎: "九州", 熊本: "九州", 大分: "九州", 宮崎: "九州", 鹿児島: "九州", 沖縄: "九州",
};

const PREF_SET = new Set<string>(PREFECTURES);

export function isPrefecture(s: string | null | undefined): s is Prefecture {
  return !!s && PREF_SET.has(s);
}

/** `東京都` / `大阪府` / `鳥取県` / ` 東京 ` → `東京`; anything else → null. */
export function normalizePref(raw: string | null | undefined): Prefecture | null {
  if (!raw) return null;
  const s = raw.normalize("NFKC").trim();
  if (isPrefecture(s)) return s;
  const stripped = s.replace(/[都府県]$/, "");
  return isPrefecture(stripped) ? stripped : null;
}

/** `東京1` → { pref: 東京, num: 1 }; `（比）近畿`, `東京`, `東京10x` → null. */
export function parseKu(district: string): { pref: Prefecture; num: number } | null {
  const m = /^(\D+?)(\d+)$/.exec(district);
  if (!m || !isPrefecture(m[1])) return null;
  return { pref: m[1], num: Number(m[2]) };
}

/** `東京1区` / `東京１` / `東京都1区` → `東京1`; null if it is not a 小選挙区 name. */
export function normalizeKu(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const s = raw.normalize("NFKC").trim().replace(/区$/, "");
  const m = /^(\D+?)(\d+)$/.exec(s);
  if (!m) return null;
  const pref = normalizePref(m[1]);
  return pref ? `${pref}${Number(m[2])}` : null;
}

export const BLOCK_PREFIX = "（比）";

export function isBlockDistrict(district: string): boolean {
  return district.startsWith(BLOCK_PREFIX);
}

/** The 衆議院 district string of a prefecture's 比例ブロック, e.g. 鳥取 → `（比）中国`. */
export function blockDistrictOf(pref: Prefecture): string {
  return BLOCK_PREFIX + PREF_TO_BLOCK[pref];
}

export const SANGIIN_NATIONAL = "比例";

/** Prefectures of a 参議院 選挙区 (`鳥取・島根` → [鳥取, 島根]); [] for 全国比例. */
export function sangiinPrefs(district: string): string[] {
  if (district === SANGIIN_NATIONAL) return [];
  return district.split("・").map((s) => s.trim());
}

/** Sort by reading (yomikata has irregular spaces), then by name. */
export function compareYomi(a: { yomi: string; name: string }, b: { yomi: string; name: string }): number {
  const ya = a.yomi.replace(/\s+/g, "");
  const yb = b.yomi.replace(/\s+/g, "");
  return ya.localeCompare(yb, "ja") || a.name.localeCompare(b.name, "ja");
}

/** `逢沢  一郎` → `逢沢 一郎` (the member lists pad names with runs of spaces). */
export function tidyName(name: string): string {
  return name.replace(/[\s　]+/g, " ").trim();
}
