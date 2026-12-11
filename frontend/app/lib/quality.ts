/**
 * Vocabulary, colours and helpers for the exchange quality labels
 * (specs/speech-quality-labels §3, specs/speech-quality-ui §4). Mirrors data/speech_quality/prompt.py.
 */

import type {
  QualityAnswerCounts,
  QualityContribution,
  QualityCounts,
  QualityExchange,
  QualityExtent,
  QualityFunction,
  QualityIssue,
  QualityIssueType,
  QualityOutcome,
  QualityPerson,
  QualityResponsible,
  QualitySide,
} from "@/app/types";

export const FUNCTIONS: QualityFunction[] = ["legislation", "oversight", "policy", "representation", "procedural", "none"];
export const CONTRIBUTIONS: QualityContribution[] = ["substantive", "limited", "none"];
export const ISSUE_TYPES: QualityIssueType[] = [
  "softball",
  "grandstanding",
  "redundant",
  "private_scandal",
  "personal_attack",
  "procedural_dispute",
  "evasive",
];
export const QUESTIONER_ISSUE_TYPES: QualityIssueType[] = [
  "softball",
  "grandstanding",
  "redundant",
  "private_scandal",
  "personal_attack",
  "procedural_dispute",
];
export const ANSWERER_ISSUE_TYPES: QualityIssueType[] = ["evasive", "personal_attack", "procedural_dispute"];
export const OUTCOMES: QualityOutcome[] = ["new_information", "commitment", "proposal"];

export const FUNCTION_JA: Record<QualityFunction, string> = {
  legislation: "法案審査",
  oversight: "行政監視",
  policy: "政策論議",
  representation: "地域・団体の要望",
  procedural: "議事運営",
  none: "その他",
};

export const FUNCTION_DESC_JA: Record<QualityFunction, string> = {
  legislation: "法案の内容・穴・修正を審査する",
  oversight: "公金の使途、権限行使、行政の失敗、公職に関わる不祥事を監視する",
  policy: "政府が何をすべきかを議論する",
  representation: "特定の地域・集団の具体的な問題を政府に伝える",
  procedural: "時間・順番など議事の進行",
  none: "いずれでもない（私生活スキャンダル、雑談など）",
};

export const CONTRIBUTION_JA: Record<QualityContribution, string> = {
  substantive: "成果あり",
  limited: "成果は限定的",
  none: "成果なし",
};

export const CONTRIBUTION_SHORT_JA: Record<QualityContribution, string> = {
  substantive: "成果あり",
  limited: "限定的",
  none: "成果なし",
};

/** Metric labels in the ranking "並び替え" menu ("成果は限定的の割合" would not read naturally). */
export const CONTRIBUTION_METRIC_JA: Record<QualityContribution, string> = {
  substantive: "成果ありの割合",
  limited: "成果が限定的な割合",
  none: "成果なしの割合",
};

export const CONTRIBUTION_DESC_JA: Record<QualityContribution, string> = {
  substantive: "事実が明らかになった、法案の問題点が検証された、具体的な約束が出た、まだ採られていない具体的な提案が記録に残った",
  limited: "一部に意味はあるが成果は限られる（質問が一般的・散漫で掘り下げがない等）",
  none: "政治を前に進める要素がほぼない",
};

export const ISSUE_JA: Record<QualityIssueType, string> = {
  private_scandal: "私生活スキャンダル",
  redundant: "同じ質問の繰り返し",
  evasive: "答弁のはぐらかし",
  procedural_dispute: "議事をめぐる争い",
  grandstanding: "演説・宣伝",
  softball: "答えやすい質問",
  personal_attack: "人格攻撃",
};

export const ISSUE_DESC_JA: Record<QualityIssueType, string> = {
  private_scandal: "公務と無関係な私生活への追及（公金・公的権限に関わる不祥事は行政監視であり該当しない）",
  redundant: "すでに答弁された質問を新しい角度や証拠なしに繰り返す（はぐらかされたための再質問は該当しない）",
  evasive: "具体的な質問への明らかなはぐらかし（正当な理由のない答弁拒否、紋切り型の読み上げ、別の質問への回答）",
  procedural_dispute: "時間をめぐる争い、発言撤回の要求、やじ、審議中断",
  grandstanding: "実質的な質問のない演説、党の宣伝",
  softball: "用意された好意的な答弁を引き出すだけの質問（称賛＋「御所見を」、「意義を説明してください」など）",
  personal_attack: "政策ではなく人格・能力への攻撃",
};

export const OUTCOME_JA: Record<QualityOutcome, string> = {
  new_information: "新事実が出た",
  commitment: "具体的な約束",
  proposal: "新しい提案",
};

export const OUTCOME_METRIC_JA: Record<QualityOutcome, string> = {
  new_information: "新事実が出た割合",
  commitment: "具体的な約束を引き出した割合",
  proposal: "新しい提案をした割合",
};

export const OUTCOME_SHORT_JA: Record<QualityOutcome, string> = {
  new_information: "新事実",
  commitment: "約束",
  proposal: "提案",
};

export const RESPONSIBLE_JA: Record<QualityResponsible, string> = {
  questioner: "質問者",
  answerer: "答弁者",
  both: "双方",
  neither: "なし",
};

export const SIDE_JA: Record<QualitySide, string> = {
  questioner: "質問者",
  answerer: "答弁者",
  both: "双方",
};

export const EXTENT_JA: Record<QualityExtent, string> = {
  part: "一部",
  most: "大半",
};

export const TOPIC_JA: Record<string, string> = {
  Defence: "防衛",
  DecliningBirthrate: "少子化",
  NuclearPower: "原発",
  ClimateChange: "気候変動",
  Economy: "経済対策",
  LivingCostandTax: "物価高対策・減税と賃上げ",
  SocialSecurity: "社会保障全般（医療・介護）",
  Pension: "年金制度",
  FamilySeparate: "夫婦別姓",
  OnlineVoting: "オンライン投票",
  MyNumber: "マイナンバー",
  LGBT: "LGBT",
  other: "その他",
};

export function topicJa(topic: string | null | undefined): string {
  if (!topic) return "その他";
  return TOPIC_JA[topic] ?? topic;
}

/** Tailwind classes per contribution: bar fill, chip, list item accent; plus the ring colour for SVG. */
export const CONTRIBUTION_STYLE: Record<
  QualityContribution,
  { bar: string; chip: string; dot: string; item: string; ring: string; note: string }
> = {
  // semantic tokens (frontend/DESIGN.md): success / warning / error
  substantive: {
    bar: "bg-success",
    chip: "border-transparent bg-success-soft text-on-success-soft",
    dot: "bg-success",
    item: "border-line border-l-success bg-success-soft",
    ring: "var(--color-success)",
    note: "border-transparent bg-success-soft",
  },
  limited: {
    bar: "bg-warning",
    chip: "border-transparent bg-warning-soft text-on-warning-soft",
    dot: "bg-warning",
    item: "border-line border-l-warning bg-warning-soft",
    ring: "var(--color-warning)",
    note: "border-transparent bg-warning-soft",
  },
  none: {
    bar: "bg-error",
    chip: "border-transparent bg-error-soft text-on-error-soft",
    dot: "bg-error",
    item: "border-line border-l-error bg-error-soft",
    ring: "var(--color-error)",
    note: "border-transparent bg-error-soft",
  },
};

export const FUNCTION_STYLE: Record<QualityFunction, { bar: string; chip: string; dot: string }> = {
  legislation: { bar: "bg-sky-500/80", chip: "border-sky-400/30 bg-sky-500/15 text-sky-100", dot: "bg-sky-500/80" },
  oversight: { bar: "bg-violet-500/80", chip: "border-violet-400/30 bg-violet-500/15 text-violet-100", dot: "bg-violet-500/80" },
  policy: { bar: "bg-cyan-500/80", chip: "border-cyan-400/30 bg-cyan-500/15 text-cyan-100", dot: "bg-cyan-500/80" },
  representation: { bar: "bg-teal-500/80", chip: "border-teal-400/30 bg-teal-500/15 text-teal-100", dot: "bg-teal-500/80" },
  procedural: { bar: "bg-ink-muted", chip: "border-line bg-surface-raised text-ink", dot: "bg-ink-muted" },
  none: { bar: "bg-ink-disabled", chip: "border-line bg-surface-raised text-ink-muted", dot: "bg-ink-disabled" },
};

export const ISSUE_CHIP = "border-transparent bg-error-soft text-on-error-soft";
export const ISSUE_CHIP_PART = "border-transparent bg-warning-soft text-on-warning-soft";
export const OUTCOME_CHIP = "border-transparent bg-info-soft text-on-info-soft";

export function rate(n: number | undefined | null, d: number | undefined | null): number {
  if (!n || !d || !Number.isFinite(n) || !Number.isFinite(d) || d <= 0) return 0;
  return Math.max(0, Math.min(1, n / d));
}

/** Share as a percent. Below 1% reads 1%未満; a column keeps one number of decimals (DESIGN.md "Data Visualisation"). */
export function pct(x: number, digits = 0): string {
  if (x > 0 && x < 0.01) return "1%未満";
  if (x <= 0 || x >= 1) return `${Math.round(x * 100)}%`;
  return `${(x * 100).toFixed(digits)}%`;
}

export function issueTotal(c: { part: number; most: number } | undefined): number {
  return c ? (c.part ?? 0) + (c.most ?? 0) : 0;
}

export function issueLabel(i: QualityIssue): string {
  return `${ISSUE_JA[i.type] ?? i.type}（${SIDE_JA[i.by] ?? i.by}・${EXTENT_JA[i.extent] ?? i.extent}）`;
}

export function speechIdOf(issueId: string, order: number): string {
  return `${issueId}_${String(order).padStart(3, "0")}`;
}

/** speechID → the exchange it belongs to, for every exchange in a person's file. */
export function indexExchanges(exchanges: QualityExchange[] | null | undefined): Map<string, QualityExchange> {
  const map = new Map<string, QualityExchange>();
  for (const ex of exchanges ?? []) {
    for (const o of ex.orders ?? []) {
      const id = speechIdOf(ex.issue_id, o);
      if (!map.has(id)) map.set(id, ex);
    }
    if (!map.has(ex.start_speech_id)) map.set(ex.start_speech_id, ex);
  }
  return map;
}

export function yearMonth(d: string | null | undefined): string {
  if (!d) return "";
  const [y, m] = d.slice(0, 7).split("-");
  return `${y}年${Number(m)}月`;
}

/** Per-person metrics the explorer can rank by: every count in the aggregate, as a share of the role's exchanges. */
export type QualityMetricKey = string;

export interface QualityMetric {
  key: QualityMetricKey;
  label: string;
  group: string;
  role: "questioner" | "answerer";
  /** share = numerator / exchanges in that role; count = the raw number of exchanges */
  kind: "share" | "count";
  hint: string;
  value: (q: QualityCounts | null, a: QualityAnswerCounts | null) => { num: number; den: number } | null;
}

const qShare = (f: (q: QualityCounts) => number) => (q: QualityCounts | null) => (q && q.n ? { num: f(q), den: q.n } : null);
const aShare = (f: (a: QualityAnswerCounts) => number) => (_q: QualityCounts | null, a: QualityAnswerCounts | null) =>
  a && a.n ? { num: f(a), den: a.n } : null;

export const QUALITY_METRICS: QualityMetric[] = [
  { key: "n_q", label: "質問した回数", group: "件数", role: "questioner", kind: "count", hint: "質問者として始めたやり取りの数", value: (q) => (q ? { num: q.n, den: 1 } : null) },
  { key: "n_a", label: "答弁した回数", group: "件数", role: "answerer", kind: "count", hint: "答弁者として関わったやり取りの数", value: (_q, a) => (a ? { num: a.n, den: 1 } : null) },

  ...CONTRIBUTIONS.map((c): QualityMetric => ({
    key: `contribution_${c}`, label: CONTRIBUTION_METRIC_JA[c], group: "成果（質問者として）", role: "questioner", kind: "share",
    hint: CONTRIBUTION_DESC_JA[c], value: qShare((q) => q.contribution[c]),
  })),
  ...OUTCOMES.map((o): QualityMetric => ({
    key: `outcome_${o}`, label: OUTCOME_METRIC_JA[o], group: "成果の内訳（質問者として）", role: "questioner", kind: "share",
    hint: OUTCOME_JA[o], value: qShare((q) => q.outcomes[o]),
  })),

  { key: "flagged_any", label: "問題点が指摘された割合", group: "問題点（質問者側）", role: "questioner", kind: "share", hint: "質問者側に一つ以上の問題点が付いたやり取り", value: qShare((q) => q.flagged?.any ?? 0) },
  { key: "flagged_most", label: "大半が問題とされた割合", group: "問題点（質問者側）", role: "questioner", kind: "share", hint: "やり取りの大半を占める問題点が質問者側に付いたもの", value: qShare((q) => q.flagged?.most ?? 0) },
  ...QUESTIONER_ISSUE_TYPES.map((t): QualityMetric => ({
    key: `issue_${t}`, label: `${ISSUE_JA[t]}の割合`, group: "問題点（質問者側）", role: "questioner", kind: "share",
    hint: ISSUE_DESC_JA[t], value: qShare((q) => issueTotal(q.issues[t])),
  })),

  ...FUNCTIONS.map((f): QualityMetric => ({
    key: `function_${f}`, label: `${FUNCTION_JA[f]}の割合`, group: "何のための議論か", role: "questioner", kind: "share",
    hint: FUNCTION_DESC_JA[f], value: qShare((q) => q.function[f]),
  })),

  { key: "a_flagged_any", label: "問題点が指摘された割合（答弁者として）", group: "答弁者として", role: "answerer", kind: "share", hint: "答弁者側に一つ以上の問題点が付いたやり取り", value: aShare((a) => a.flagged?.any ?? 0) },
  ...ANSWERER_ISSUE_TYPES.map((t): QualityMetric => ({
    key: `a_issue_${t}`, label: `${ISSUE_JA[t]}の割合（答弁者として）`, group: "答弁者として", role: "answerer", kind: "share",
    hint: ISSUE_DESC_JA[t], value: aShare((a) => issueTotal(a.issues[t])),
  })),
  { key: "a_outcome_new_information", label: "新事実が出た割合（答弁者として）", group: "答弁者として", role: "answerer", kind: "share", hint: "答弁で新しい事実・数字が出たやり取り", value: aShare((a) => a.outcomes.new_information) },
  { key: "a_outcome_commitment", label: "具体的な約束をした割合（答弁者として）", group: "答弁者として", role: "answerer", kind: "share", hint: "「検討する」以上の具体的な約束をした答弁", value: aShare((a) => a.outcomes.commitment) },
];

/**
 * Default sort for the ranking. 成果ありの割合 saturates (of 719 questioners with ≥20 exchanges, 163 tie at 100%,
 * median 96%), so its order is mostly noise; 新事実が出た割合 spreads out (median ~12%). Proposal, to be confirmed.
 */
export const DEFAULT_METRIC_KEY: QualityMetricKey = "outcome_new_information";

/** Fewest exchanges (in the metric's role) for a rank or a percentile band. Proposal, to be confirmed. */
export const RANK_MIN_COUNT = 20;
/** Fewest exchanges in one committee before its shares are shown. Proposal, to be confirmed. */
export const COMMITTEE_RATE_MIN_COUNT = 10;

const sameValue = (a: number, b: number) => Math.abs(a - b) <= 1e-12;

/**
 * Standard competition ranking ("1224") over values already sorted in display order:
 * equal values share the rank of the first of them; `tied` is how many share it.
 */
export function rankWithTies(sorted: number[]): Array<{ rank: number; tied: number }> {
  const out: Array<{ rank: number; tied: number }> = new Array(sorted.length);
  let i = 0;
  while (i < sorted.length) {
    let j = i + 1;
    while (j < sorted.length && sameValue(sorted[j], sorted[i])) j++;
    for (let k = i; k < j; k++) out[k] = { rank: i + 1, tied: j - i };
    i = j;
  }
  return out;
}

/**
 * Ranks every value by its standing, highest value = 1位, whatever order the list is shown in.
 * Returns ranks in the same order as `values`, so a row keeps its rank and 同率 count when the display order flips.
 */
export function ranksHighFirst(values: number[]): Array<{ rank: number; tied: number }> {
  const order = values.map((_, i) => i).sort((a, b) => values[b] - values[a]);
  const sortedRanks = rankWithTies(order.map((i) => values[i]));
  const out: Array<{ rank: number; tied: number }> = new Array(values.length);
  order.forEach((idx, k) => {
    out[idx] = sortedRanks[k];
  });
  return out;
}

export interface PercentileBand {
  /** e.g. 上位10〜25% */
  label: string;
  /** peers strictly better than `value` */
  better: number;
  /** peers equal to `value` (the person included when they are among the peers) */
  tied: number;
  total: number;
}

const BANDS: Array<{ upTo: number; label: string }> = [
  { upTo: 0.1, label: "上位10%以内" },
  { upTo: 0.25, label: "上位10〜25%" },
  { upTo: 0.5, label: "上位25〜50%" },
  { upTo: 0.75, label: "下位25〜50%" },
  { upTo: Infinity, label: "下位25%以内" },
];

/**
 * Where `value` falls among `peers` (higher is better unless `higherIsBetter` is false).
 * A tied block is placed at its middle, so 163 members tied at the top of 719 read as 上位10〜25%, not 上位10%以内.
 */
export function percentileBand(value: number, peers: number[], higherIsBetter = true): PercentileBand | null {
  if (!peers.length || !Number.isFinite(value)) return null;
  let better = 0;
  let tied = 0;
  for (const v of peers) {
    if (sameValue(v, value)) tied++;
    else if (higherIsBetter ? v > value : v < value) better++;
  }
  const total = peers.length;
  const mid = (better + Math.max(tied, 1) / 2) / total;
  const band = BANDS.find((b) => mid <= b.upTo) ?? BANDS[BANDS.length - 1];
  return { label: band.label, better, tied, total };
}

export function metricByKey(key: QualityMetricKey): QualityMetric {
  return QUALITY_METRICS.find((m) => m.key === key) ?? QUALITY_METRICS[0];
}

/** `value` is the share (0..1) or the count; `n` is the number of exchanges in the metric's role. */
export function metricValue(p: QualityPerson, key: QualityMetricKey): { value: number; n: number } | null {
  const m = metricByKey(key);
  const v = m.value(p.as_questioner, p.as_answerer);
  if (!v) return null;
  const n = m.role === "answerer" ? (p.as_answerer?.n ?? 0) : (p.as_questioner?.n ?? 0);
  return { value: m.kind === "count" ? v.num : rate(v.num, v.den), n };
}

export function metricGroups(): Array<{ group: string; metrics: QualityMetric[] }> {
  const out: Array<{ group: string; metrics: QualityMetric[] }> = [];
  for (const m of QUALITY_METRICS) {
    const g = out.find((x) => x.group === m.group);
    if (g) g.metrics.push(m);
    else out.push({ group: m.group, metrics: [m] });
  }
  return out;
}

/** The answerer-side issue types a person was flagged for, most frequent first, as shares of the exchanges they answered. */
export function topAnswererIssues(a: QualityAnswerCounts | null, limit = 2, minShare = 0.03): Array<{ type: QualityIssueType; share: number }> {
  if (!a || !a.n) return [];
  return ANSWERER_ISSUE_TYPES.map((type) => ({ type, share: rate(issueTotal(a.issues[type]), a.n) }))
    .filter((x) => x.share >= minShare)
    .sort((a, b) => b.share - a.share)
    .slice(0, limit);
}

/** The questioner-side issue types a person was flagged for, most frequent first, as shares of their exchanges. */
export function topIssues(q: QualityCounts | null, limit = 2, minShare = 0.03): Array<{ type: QualityIssueType; share: number }> {
  if (!q || !q.n) return [];
  return QUESTIONER_ISSUE_TYPES.map((type) => ({ type, share: rate(issueTotal(q.issues[type]), q.n) }))
    .filter((x) => x.share >= minShare)
    .sort((a, b) => b.share - a.share)
    .slice(0, limit);
}

export interface CommitteeRow {
  house: string | null;
  meeting: string | null;
  role: "questioner" | "answerer";
  n: number;
  substantive: number;
  newInformation: number;
}

/**
 * One person's own exchanges grouped by house + committee and role, most exchanges first.
 * An exchange where they both asked and answered (`role: "both"`) counts once in each role.
 */
export function committeeBreakdown(exchanges: QualityExchange[]): CommitteeRow[] {
  const map = new Map<string, CommitteeRow>();
  for (const ex of exchanges) {
    const roles: Array<"questioner" | "answerer"> = ex.role === "both" ? ["questioner", "answerer"] : [ex.role];
    for (const role of roles) {
      const key = `${role}\u0000${ex.house ?? ""}\u0000${ex.meeting ?? ""}`;
      let row = map.get(key);
      if (!row) {
        row = { house: ex.house ?? null, meeting: ex.meeting ?? null, role, n: 0, substantive: 0, newInformation: 0 };
        map.set(key, row);
      }
      row.n++;
      if (ex.contribution === "substantive") row.substantive++;
      if ((ex.outcomes ?? []).includes("new_information")) row.newInformation++;
    }
  }
  return [...map.values()].sort(
    (a, b) => b.n - a.n || `${a.house ?? ""}${a.meeting ?? ""}`.localeCompare(`${b.house ?? ""}${b.meeting ?? ""}`, "ja"),
  );
}
