# Scaling axis accuracy: results (2026-12-03)

Spec: [README.md](README.md). Baseline: [BASELINE.md](BASELINE.md). Harness:
[`data/topic_scaling/experiments/axis_eval.py`](../../data/topic_scaling/experiments/axis_eval.py) (how to rerun in
its [README](../../data/topic_scaling/experiments/README.md)). Everything here is offline: no pipeline change, no new
ideology file, no S3 upload, no paid API call.

## Headline

| variant | what changes | test wrong side (dev-fitted midpoint) | mean test AUC | mean dev AUC | in-sample wrong side, all 1,463 labels |
|---|---|---|---|---|---|
| baseline | (what the site shows) | 107/582 (18.4 %) | 0.916 | 0.892 | 238/1,463 (16.3 %) |
| **A** | contrastive v2 reference speeches | **73/582 (12.5 %)** | **0.946** | **0.946** | **137/1,463 (9.4 %)** |
| B | per-sub-topic summary points, v1 refs | 128/582 (22.0 %) | 0.871 | 0.862 | 266/1,463 (18.2 %) |
| B2 | B weighted by keyword hits | 134/582 (23.0 %) | 0.876 | 0.867 | 263/1,463 (18.0 %) |
| A+B | points × v2 refs | 82/582 (14.1 %) | 0.926 | 0.929 | 149/1,463 (10.2 %) |

- **A wins.** Test wrong side falls by a third (18.4 % → 12.5 %), on the nine priority axes (3 defence + the six worst)
  from 63/281 (22.4 %) to 36/281 (12.8 %), elsewhere from 44/301 to 37/301. 6 of 7 canaries end up on their labelled
  side (only 野間健 does not, and he moves from the 2nd to the 20th percentile).
- **B does not help.** Keeping only the keyword-matched summary points loses information and makes things worse, alone
  and on top of A. A+B beats A on a few nuclear/MyNumber axes but collapses on 消費税 and 受益と負担.
- The baseline is reproduced exactly from the cached vectors: 243/1,463 wrong side against the served midpoints, every
  AUC in BASELINE.md, max |x − served x| = 5·10⁻⁵. (The "in-sample" 238 above refits the midpoint with the same fit, so it
  is comparable across variants; 243 uses the midpoints in `midpoints.json`.)

## Method notes

- **Population and projection.** Each axis keeps exactly the people the served file places on it (keyword gate already
  applied). x uses the `project.py` formula (`2 (e − mid)·(pro − con) / |pro − con|²`). For B, nobody lost all points
  (0 fallbacks), so the populations are identical across variants.
- **Split.** Labelled people are split per topic, 60 % dev / 40 % test, by `sha1("scaling-axis-accuracy:{topic}:{pid}")`.
  Wrong side on test uses a midpoint fitted on dev with `midpoints/fit.py`'s 3-zone fit (neutral labels used in the fit,
  only pro/con scored). AUC ignores neutral/na.
- **How v2 was written (A).** By Claude in this session, one pass, no iteration against the metric. For each axis: 3–8
  pairs; `pro[i]` and `con[i]` raise the same aspects in the same words and differ only in stance; numbered 「１．」
  headings with ・bullets like the real summaries; hard cases written in (防衛予算: 「増額自体には賛成だが増税には反対」 as
  pro, 「必要性は認めるが規模と優先順位に反対」 as con). The readings follow `labels/*.json → axis_notes`. Aspect lists came
  from headings of keyword-matched points of dev-split and unlabelled people (defence ×3, nuclear restart and
  abolishandrenewable); the other axes from the axis statements, the axis notes and general knowledge. No test-split
  summary was read before the numbers, and no labelled person's summary text was copied into a reference.
  Because there was no tuning loop, dev numbers are close to out-of-sample too, and they agree with test (mean AUC 0.946
  on both).
- **B.** Each summary run is split into numbered points (heading + bullets, `points.py`); points containing one of the
  axis keywords are kept; mean over kept points per run, then over runs. B0 (all points, no selection) was run on defence
  as a control: AUC test 0.933 / 0.889 / 0.892 on constitution / defencebudget / collectiveselfdefence vs baseline
  0.981 / 0.907 / 0.915. Splitting into points already costs some signal; selection costs more.

## Per-axis results: test split

AUC of x for pro vs con, and pro/con people on the wrong side of the dev-fitted midpoint.

| axis | n test | baseline AUC | A AUC | B AUC | B2 AUC | A+B AUC | baseline wrong | A wrong | B wrong | B2 wrong | A+B wrong |
|---|---|---|---|---|---|---|---|---|---|---|---|
| defence/constitution | 21 | 0.981 | 0.962 | 1.000 | 0.962 | 0.962 | 2 | 1 | 5 | 5 | 3 |
| defence/defencebudget | 34 | 0.907 | **0.976** | 0.858 | 0.824 | 0.913 | 5 | **1** | 9 | 10 | 4 |
| defence/collectiveselfdefence | 37 | 0.915 | **0.991** | 0.617 | 0.617 | 0.930 | 10 | **3** | 17 | 17 | 7 |
| nuclear/restart | 43 | 0.873 | 0.967 | 0.941 | 0.941 | **1.000** | 11 | 6 | 5 | 5 | **1** |
| nuclear/newbuildandextendlifetime | 29 | 0.911 | 0.978 | 0.900 | 0.928 | **1.000** | 4 | 3 | 6 | 4 | 2 |
| nuclear/export | 15 | 1.000 | 0.917 | 0.944 | 0.944 | 1.000 | 1 | 1 | 1 | 1 | 1 |
| nuclear/abolishandrenewable | 47 | 0.782 | **0.888** | 0.665 | 0.688 | 0.814 | 13 | **9** | 14 | 15 | 11 |
| climatechange/fossilfuelreduction | 39 | 0.830 | 0.744 | 0.841 | 0.859 | 0.826 | 9 | 9 | 7 | 8 | 9 |
| climatechange/nuclearenergyuse | 29 | 0.861 | 0.899 | 0.870 | 0.865 | **0.971** | 5 | 5 | 6 | 6 | 2 |
| economy/monetarypolicyreview | 14 | 1.000 | 0.933 | 0.911 | 0.911 | 1.000 | 0 | 9 | 2 | 7 | 3 |
| livingcostandtax/consumptionhaxincrease | 25 | 0.786 | **0.833** | 0.810 | 0.810 | 0.460 | 8 | **4** | 7 | 7 | 5 |
| socialsecurity/benefitburdenbalance | 36 | 0.864 | **0.934** | 0.831 | 0.827 | 0.671 | 6 | 7 | 8 | 8 | 10 |
| pension/pensionreformtransparency | 9 | 1.000 | 1.000 | 1.000 | 1.000 | 1.000 | 2 | 2 | 0 | 0 | 1 |
| familyseparate/selectivefamilyseparate | 26 | 0.955 | **0.992** | 0.835 | 0.895 | 0.970 | 3 | 2 | 4 | 3 | 2 |
| onlinevoting/introduction | 10 | 0.833 | 0.958 | 0.792 | 0.833 | 0.875 | 2 | 1 | 2 | 2 | 2 |
| onlinevoting/electoralsystemimpact | 7 | 1.000 | 1.000 | 1.000 | 1.000 | 1.000 | 1 | 0 | 2 | 2 | 0 |
| onlinevoting/technicalchallenges | 4 | 1.000 | 1.000 | 1.000 | 1.000 | 1.000 | 1 | 1 | 3 | 3 | 0 |
| mynumber/popularizationconcerns | 40 | 0.957 | 1.000 | 0.943 | 0.927 | 0.987 | 6 | 0 | 4 | 6 | 3 |
| mynumber/privacysecurity | 24 | 0.896 | 0.978 | 0.496 | 0.452 | 0.948 | 4 | 2 | 9 | 13 | 4 |
| mynumber/mandatory | 12 | 0.771 | 0.829 | 0.857 | 0.857 | **1.000** | 5 | 3 | 4 | 1 | 2 |
| mynumber/healthinsuranceintegration | 25 | 0.917 | 0.924 | 0.958 | 1.000 | 0.896 | 5 | 2 | 5 | 4 | 6 |
| mynumber/digitalization | 27 | 0.960 | 1.000 | 0.920 | 0.920 | 1.000 | 2 | 0 | 5 | 4 | 2 |
| lgbtq/samesexmarriage | 20 | 0.988 | 1.000 | 0.964 | 0.964 | 1.000 | 2 | 2 | 2 | 2 | 1 |
| lgbtq/publicunderstanding | 9 | 1.000 | 1.000 | 0.944 | 1.000 | 1.000 | 0 | 0 | 1 | 1 | 1 |
| **total / mean** | 582 | 0.916 | **0.946** | 0.871 | 0.876 | 0.926 | 107 (18.4 %) | **73 (12.5 %)** | 128 (22.0 %) | 134 (23.0 %) | 82 (14.1 %) |

## Per-axis results: dev split, and Spearman ρ against baseline x

ρ is over everyone on the axis (not just labelled people). A low ρ means the axis now orders people differently; that is
intended where the baseline was wrong, but worth a look below ~0.4.

| axis | n dev | baseline AUC | A AUC | B AUC | B2 AUC | A+B AUC | A ρ | B ρ | A+B ρ |
|---|---|---|---|---|---|---|---|---|---|
| defence/constitution | 25 | 0.909 | 1.000 | 0.929 | 0.929 | 0.994 | 0.79 | 0.63 | 0.59 |
| defence/defencebudget | 54 | 0.769 | 0.986 | 0.695 | 0.699 | 0.923 | 0.53 | 0.59 | 0.53 |
| defence/collectiveselfdefence | 42 | 0.785 | 0.926 | 0.723 | 0.709 | 0.963 | 0.60 | 0.35 | 0.45 |
| nuclear/restart | 84 | 0.804 | 0.987 | 0.912 | 0.912 | 0.993 | 0.65 | 0.62 | 0.58 |
| nuclear/newbuildandextendlifetime | 42 | 0.930 | 0.971 | 0.926 | 0.908 | 0.971 | 0.85 | 0.54 | 0.71 |
| nuclear/export | 29 | 0.867 | 0.950 | 0.992 | 0.992 | 1.000 | 0.72 | 0.60 | 0.56 |
| nuclear/abolishandrenewable | 80 | 0.820 | 0.878 | 0.751 | 0.767 | 0.892 | 0.66 | 0.56 | 0.49 |
| climatechange/fossilfuelreduction | 58 | 0.926 | 0.819 | 0.926 | 0.907 | 0.861 | **0.11** | 0.82 | 0.23 |
| climatechange/nuclearenergyuse | 33 | 0.961 | 0.943 | 1.000 | 1.000 | 0.978 | 0.76 | 0.72 | 0.61 |
| economy/monetarypolicyreview | 14 | 0.900 | 0.625 | 0.850 | 0.875 | 0.975 | 0.74 | 0.51 | 0.32 |
| livingcostandtax/consumptionhaxincrease | 36 | 0.786 | 0.930 | 0.852 | 0.852 | 0.465 | 0.48 | 0.56 | 0.21 |
| socialsecurity/benefitburdenbalance | 47 | 0.754 | 1.000 | 0.764 | 0.754 | 0.793 | 0.41 | 0.43 | 0.29 |
| pension/pensionreformtransparency | 25 | 0.840 | 0.859 | 0.731 | 0.731 | 0.667 | 0.82 | 0.72 | 0.60 |
| familyseparate/selectivefamilyseparate | 36 | 0.830 | 0.983 | 0.979 | 0.990 | 1.000 | 0.74 | 0.73 | 0.58 |
| onlinevoting/introduction | 17 | 1.000 | 1.000 | 1.000 | 1.000 | 1.000 | 0.91 | 0.92 | 0.88 |
| onlinevoting/electoralsystemimpact | 15 | 1.000 | 1.000 | 0.923 | 1.000 | 1.000 | 0.89 | 0.85 | 0.66 |
| onlinevoting/technicalchallenges | 11 | 1.000 | 0.958 | 0.792 | 0.833 | 1.000 | 0.86 | 0.74 | 0.82 |
| mynumber/popularizationconcerns | 56 | 0.947 | 1.000 | 0.919 | 0.895 | 0.977 | 0.54 | 0.82 | 0.48 |
| mynumber/privacysecurity | 34 | 0.938 | 0.969 | 0.578 | 0.585 | 0.962 | 0.62 | 0.52 | 0.45 |
| mynumber/mandatory | 22 | 0.810 | 0.914 | 0.724 | 0.733 | 0.943 | 0.80 | 0.46 | 0.63 |
| mynumber/healthinsuranceintegration | 36 | 0.978 | 1.000 | 0.904 | 0.904 | 0.997 | 0.76 | 0.70 | 0.71 |
| mynumber/digitalization | 46 | 0.904 | 1.000 | 0.844 | 0.862 | 0.964 | 0.79 | 0.71 | 0.62 |
| lgbtq/samesexmarriage | 31 | 0.960 | 0.995 | 0.970 | 0.960 | 0.975 | 0.79 | 0.85 | 0.73 |
| lgbtq/publicunderstanding | 8 | 1.000 | 1.000 | 1.000 | 1.000 | 1.000 | 0.65 | 0.80 | 0.61 |
| **mean** | | 0.892 | **0.946** | 0.862 | 0.867 | 0.929 | | | |

**Party means (sanity check).** Under A the defence axes order the parties as expected: 防衛予算 共産 −0.73, れ新 −0.44,
社民 −0.36, 立憲 +0.07, 維新 +0.69, 自民 +0.74 (baseline: 共産 −0.10, 立憲 +0.01, 自民 +0.25, a much flatter spread with
共産 *less* con than れ新). 集団的自衛権: 共産 −0.56, 社民 −0.29, 立憲 +0.12, 公明 +0.71, 自民 +0.82. On 原発廃止と再エネ the
baseline put every party between −0.93 and −0.32 (all "con"); A spreads them with 社民 +0.64, 共産 +0.56, れ新 +0.53 at the
phase-out end and 参政 −0.23, 自民 −0.04 at the keep-nuclear end.

## Canaries

x and percentile within the axis; side = side of the dev-fitted midpoint of that variant. ✓ = labelled side.

| person | axis | label (split) | baseline x (pct) | A x (pct) | B x (pct) | A+B x (pct) |
|---|---|---|---|---|---|---|
| 住吉寛紀 (維新, 689) | 防衛予算の増額 | pro (dev) | −0.09 (p16) ✗ | **+0.80 (p72) ✓** | −0.35 (p15) ✗ | +0.47 (p67) ✓ |
| 横沢高徳 (立憲, 4542) | 防衛予算の増額 | con (test) | −0.64 (p1) ✓ | −0.16 (p15) ✓ | −0.34 (p16) ✓ | −0.25 (p18) ✓ |
| 野間健 (1651) | 防衛予算の増額 | pro (test) | −0.45 (p2) ✗ | −0.04 (p20) ✗ | −0.37 (p13) ✗ | −0.21 (p20) ✗ |
| 宗清皇一 (自民, 3189) | 防衛予算の増額 | pro (dev) | −0.24 (p7) ✗ | **+0.63 (p57) ✓** | −0.04 (p39) ✗ | +0.11 (p38) ✗ |
| 木内孝胤 (維新, 3087) | 集団的自衛権の行使 | pro (dev) | −0.56 (p7) ✗ | **+0.80 (p70) ✓** | −0.46 (p52) ✗ | +0.72 (p89) ✓ |
| 舟山康江 (4540) | 集団的自衛権の行使 | con (dev) | +0.52 (p95) ✗ | **+0.23 (p31) ✓** | −0.68 (p27) ✓ | −0.37 (p20) ✓ |
| 青木愛 (立憲, 5710) | 自衛隊の憲法明記 | con (dev) | −0.52 (p89) ✗ | **+0.03 (p24) ✓** | −0.97 (p31) ✓ | +0.09 (p51) ✗ |

Score: baseline 1/7, **A 6/7**, B 3/7, A+B 5/7. Only 横沢 and 野間 fall in the test split; the other five are dev, but A was
not tuned on them (no person-specific text, one pass).

- **住吉寛紀, 防衛予算の増額.** Summary run 1 opens 「１．防衛費の増額自体には賛成」 and 「２．防衛費のための増税には反対」
  (財源は税収の増加分や決算剰余金で、復興特別所得税の転用には疑問), then 「３．財源の作り方と使い道の透明性を重視」
  (43兆円の使い道). The v1 axis read his financing vocabulary as con: x −0.09, p16, wrong side. With v2, where the
  "増額に賛成・増税に反対" case is a pro reference and financing words appear on both sides, he goes to +0.80 (p72), clearly
  pro. B alone does not help: all three kept points are about money, which v1 calls con.
- **横沢高徳, 防衛予算の増額.** Points: 「防衛力強化の中身・財源の説明不足への批判」, 「防衛財源の確保策に対する懸念」,
  「防衛関係費の突出した増額と予算配分への批判」 (「必要な防衛関係費を確保すること自体には反対しない」), and
  「食料安全保障を国の守りの重要な柱とする主張」. Label con, which the baseline had right but at the 1st percentile of the
  whole Diet, beyond the 共産 mean. A keeps him con but at p15, behind 共産 (mean −0.73), which matches a "need accepted,
  scale and priority opposed" stance. B keeps all four points (the food-security one contains 予算), so B cannot isolate the
  defence part for him.
- **野間健, 防衛予算の増額** (the miss). Points: 「１．防衛増税に反対」 (撤回すべき, 年金の積立金剰余金や復興財源の転用に強く反対,
  「国民や被災地への裏切り」), 「２．防衛費の増額には条件付きで理解」 (本当に必要な予算を積み上げた結果としての増額は否定しない),
  and 「６．食料安全保障の強化を重視」. The labeller read pro (increase accepted, only financing opposed). His strongest
  language is against the tax and against the transfers, and his acceptance is conditional, so A moves him from p2 to p20
  but not across the midpoint. Arguably borderline (pro vs neutral); not fixable by embeddings without over-weighting a
  single conditional sentence.
- **宗清皇一, 防衛予算の増額.** 「１．防衛力の強化に基本的に賛成（財政の持続性とあわせて重視）」: GDP比2%への増額を前向きに
  受け止め, 「防衛や外交の予算は十分とは言いがたい」; also 「３．長期の予算計画には慎重」 and fiscal-health points. Baseline
  p7 (wrong) because most of his text is about 財政. A: +0.63, p57, pro.
- **木内孝胤, 集団的自衛権の行使.** 「１．集団的自衛権の行使容認は、条件付きで賛成」 (専守防衛の範囲内なら以前から賛成, but
  手続きが強引), plus points on 安全保障の法整備, 政府の進め方に批判的, 日米安保の強化. Baseline p7: his criticism of the
  government's process reads as con. A: +0.80 (p70), where the v2 pairs make "process criticism" appear on both sides and
  "limited exercise is acceptable" pro.
- **舟山康江, 集団的自衛権の行使.** 「４．集団的自衛権の行使容認と、自衛隊の海外派遣に批判的」 (解釈変更による容認に疑問,
  合憲説明は無理がある). The rest of her defence summary is food security, 在日米軍の経費, 情報公開. Baseline p95 (wrong):
  her topic vector sits near the v1 pro reference on everything but this point. A: p31, con side. B alone also fixes her
  (p27), the one canary where point selection does what it was meant to.
- **青木愛, 自衛隊の憲法明記.** Only 「６．憲法改正・集団的自衛権・特定秘密保護法に慎重」 (国民の権利を縮小し、国家の権力を
  強める方向) touches the axis; the other points are soft power, 自衛官の処遇, drones, 辺野古. Baseline p89 (wrong).
  A: p24, con. A+B puts her just over the midpoint: one short point, embedded alone, is a noisy vector.

## Axes that got worse under A, and why

- **climatechange/fossilfuelreduction** (test AUC 0.830 → 0.744, dev 0.926 → 0.819, ρ 0.11). The axis now measures
  something else. The v2 con side ("gradual, keep thermal/LNG, 水素・アンモニア混焼") is very close in wording to
  pro, and most labelled people are pro (84 pro / 13 con), so the con side is a thin minority whose real summaries talk
  about energy security and cost, which the v2 pairs put on both sides. Needs a rewrite (or keep v1 for this axis).
- **economy/monetarypolicyreview** (test AUC 1.000 → 0.933, wrong 0 → 9/14; dev AUC 0.900 → 0.625). Inverted framing
  (pro = exit easing). With 14 dev people the dev-fitted midpoint is unstable, which explains most of the 9 wrong; but dev
  AUC also fell, so the v2 text (written without looking at summaries) does not separate "normalise" from "keep easing"
  in these summaries. Keep v1 or rewrite after reading dev summaries.
- **nuclear/export** (1.000 → 0.917, 15 test people, 1 wrong pair either way) and **defence/constitution** (0.981 →
  0.962 test, but dev 0.909 → 1.000): within noise.
- **socialsecurity/benefitburdenbalance**: AUC up (0.864 → 0.934 test, 0.754 → 1.000 dev) but test wrong side 6 → 7,
  a midpoint-transfer effect (dev 47 / test 36).

Why B (and A+B on some axes) is worse:

- Summary headings carry the stance ("…に賛成"), but the keyword lists are about the subject. Generic keywords
  (予算, 費用, 経費, 信頼, 理解, 慎重, システム) keep unrelated points (横沢's and 野間's food-security budget point) and drop
  related points that use other words. On 集団的自衛権 the narrow keywords often leave a single point (木内, 舟山 and
  青木 keep one each), and a single short point gives a noisy vector (AUC 0.617).
- B with v1 refs projects short single-aspect texts onto long multi-aspect reference speeches, so the length/style
  difference dominates. A+B fixes that partly, which is why A+B > B everywhere except 消費税 and 受益と負担.
- 消費税 (A+B 0.460) and 受益と負担 (0.671): not investigated in detail. Likely cause: the kept points discuss 消費税 /
  負担 from both directions (tax vs social-security funding) and the short v2 pairs for these axes are close in wording,
  so the projection of single points is mostly noise. A alone does well on both.

## Recommendation

1. **Adopt A (v2 contrastive references), behind a flag, on 22 of the 24 calibrated axes.** Keep v1 for
   `climatechange/fossilfuelreduction` and `economy/monetarypolicyreview` until their v2 text is rewritten (or drop
   their v2 files). Expected effect on the served axes: about a third fewer wrong-side placements (test 18.4 % → ~12 %;
   in-sample 16.3 % → 9.4 %), and the 住吉 / 宗清 / 木内 / 舟山 / 青木 cases fixed.
2. **Do not adopt B.** Point selection by keyword hurts on its own and does not add to A overall. If per-sub-topic text
   is still wanted (横沢 / 野間 show the topic vector mixes aspects), the route is a per-sub-topic summary from the LLM,
   which is paid and out of scope here (§3.2).
3. **Before switching:** midpoints must be refit (every x moves; ρ vs baseline is 0.4–0.9). The existing labels stay
   valid; refit with `fit.py` on the A x values and re-check `one_sided_pro` / `unclear` statuses, which were decided on
   v1 x. The 36 non-calibrated axes have no v2 text yet; they would stay on v1 (or need v2 written and checked against
   their labels).
4. **Re: §7 open question (LLM stance scoring if > 10 % remains).** A lands at 12.5 % on test and 9.4 % in-sample, right
   at the threshold. Many of the remaining errors are borderline labels (野間-type "conditional acceptance") or
   minority-side axes. Suggest shipping A first and deciding on direct LLM scoring after seeing the refit midpoints.
5. The writing method matters more than the model: the v2 texts here are a single unoptimised pass. A second pass on
   the two regressed axes plus 原発廃止と再エネ (still 9/47 wrong), reading dev summaries only, is cheap and free.

Shipping (flags `reference_version: v2`, midpoint refit, Slack announcement) is the separate step in spec §6 and needs
Ken's OK.
