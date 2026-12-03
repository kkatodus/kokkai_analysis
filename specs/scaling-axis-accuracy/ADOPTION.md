# Adopting the v2 references (spec §6)

Ken approved adoption on 2026-12-03: put variant A behind a flag and refit the midpoints. This file covers what is built
on the branch, the refit, and the switch. The switch itself publishes, so Ken does it or approves it.

## What is built (off by default)

- **Flag.** `TOPIC_SCALING_REFERENCE_VERSION=v2` (env or `data/.env`; default `v1`) makes `load_axes` use
  `examples/{sub}_example_speeches.v2.json` where one exists.
  - An axis entry with `"reference_version": "v1"` stays on v1. `climatechange/fossilfuelreduction` and
    `economy/monetarypolicyreview` are pinned this way, because both regressed under A (RESULTS.md).
  - The 36 non-calibrated axes have no v2 file and stay on v1.
- **Reference cache.** v2 reference vectors are cached as `refs/{slug}.v2.npz` next to the v1 `refs/{slug}.npz`, so
  switching back and forth never re-embeds and never overwrites the v1 cache.
- **Midpoints.** Each of the 22 v2 axes in `data/axis/midpoints.json` now carries a `v2` block (midpoint, band,
  confidence, CI, AUC, agreement, shares), fitted on v2 x. The top-level fields are the v1 values and are unchanged.
  - `project.py`'s `axis_block` reads the `v2` block only for an axis on v2 references.
  - A v2 axis with no `v2` block is published without a midpoint, rather than with a v1 midpoint that would be
    meaningless on v2 x.
  - With the flag off, the published axis blocks are identical to today's (checked on all 60 entries).
- **Served file.** An axis on v2 gets `"axis": {..., "reference_version": "v2"}`, an additive field the frontend
  ignores. v1 axes are byte-identical.
- **Refit tooling.**
  - `topic_scaling.experiments.preview_v2` writes the served `ideology.json.gz` with v2 1D x into the experiment cache.
    It never uploads.
  - `data/axis/midpoints/fit.py <dir> [ideology] [out]` now takes the ideology file and output path.
  - `topic_scaling.experiments.merge_v2_fit` turns a fit into the `v2` blocks.
  - Tests: `topic_scaling/tests/test_reference_version.py`.

## Midpoint refit on v2 x (same hand labels, all labels, in-sample)

Confidence follows the midpoints README: high when AUC ≥ 0.88 and agreement ≥ 0.8. These AUCs are in-sample and
include the dev half used to write the texts, so they are optimistic. The held-out numbers are the test columns in
RESULTS.md.

| axis | AUC v1 → v2 | agreement v1 → v2 | v2 midpoint (90 % CI) | v2 con / neutral / pro share | confidence v1 → v2 |
|---|---|---|---|---|---|
| defence/constitution | 0.94 → 0.99 | 0.91 → 0.95 | 0.31 (0.26, 0.39) | 0.38 / 0.05 / 0.57 | high → high |
| defence/defencebudget | 0.83 → 0.99 | 0.75 → 0.89 | 0.41 (0.36, 0.57) | 0.40 / 0.00 / 0.60 | medium → **high** |
| defence/collectiveselfdefence | 0.83 → 0.96 | 0.76 → 0.88 | 0.50 (0.34, 0.67) | 0.38 / 0.14 / 0.48 | medium → **high** |
| nuclear/restart | 0.83 → 0.98 | 0.75 → 0.88 | 0.05 (−0.13, 0.09) | 0.42 / 0.14 / 0.44 | medium → **high** |
| nuclear/newbuildandextendlifetime | 0.92 → 0.97 | 0.88 → 0.92 | 0.21 (0.20, 0.40) | 0.53 / 0.22 / 0.25 | high → high |
| nuclear/export | 0.92 → 0.94 | 0.88 → 0.89 | −0.08 (−0.21, 0.02) | 0.63 / 0.19 / 0.18 | high → high |
| nuclear/abolishandrenewable | 0.81 → 0.88 | 0.74 → 0.79 | 0.04 (−0.16, 0.13) | 0.26 / 0.34 / 0.41 | medium → medium |
| climatechange/nuclearenergyuse | 0.92 → 0.92 | 0.87 → 0.84 | 0.72 (0.68, 0.87) | 0.31 / 0.00 / 0.69 | high → high |
| livingcostandtax/consumptionhaxincrease | 0.79 → 0.88 | 0.79 → 0.85 | 0.55 (0.42, 0.86) | 0.56 / 0.00 / 0.44 | medium → **high** |
| socialsecurity/benefitburdenbalance | 0.81 → 0.98 | 0.81 → 0.90 | 0.30 (−0.17, 0.32) | 0.21 / 0.00 / 0.79 | medium → **high** |
| pension/pensionreformtransparency | 0.89 → 0.87 | 0.84 → 0.80 | −0.08 (−0.16, 0.09) | 0.41 / 0.05 / 0.54 | high → *medium* |
| familyseparate/selectivefamilyseparate | 0.89 → 0.99 | 0.82 → 0.92 | 0.38 (0.13, 0.45) | 0.32 / 0.00 / 0.68 | high → high |
| onlinevoting/introduction | 0.94 → 0.98 | 0.89 → 0.92 | 0.23 (−0.02, 0.28) | 0.27 / 0.09 / 0.65 | high → high |
| onlinevoting/electoralsystemimpact | 1.00 → 1.00 | 0.96 → 0.96 | −0.17 (−0.27, −0.06) | 0.26 / 0.03 / 0.71 | high → high |
| onlinevoting/technicalchallenges | 1.00 → 0.98 | 0.97 → 0.89 | −0.04 (−0.13, 0.16) | 0.30 / 0.04 / 0.65 | high → high |
| mynumber/popularizationconcerns | 0.95 → 1.00 | 0.85 → 0.97 | 0.07 (−0.04, 0.10) | 0.23 / 0.07 / 0.70 | high → high |
| mynumber/privacysecurity | 0.92 → 0.97 | 0.82 → 0.88 | 0.11 (0.01, 0.19) | 0.41 / 0.10 / 0.48 | high → high |
| mynumber/mandatory | 0.78 → 0.90 | 0.74 → 0.85 | 0.58 (0.28, 0.94) | 0.57 / 0.00 / 0.43 | medium → **high** |
| mynumber/healthinsuranceintegration | 0.96 → 0.98 | 0.88 → 0.95 | 0.11 (0.03, 0.20) | 0.29 / 0.12 / 0.58 | high → high |
| mynumber/digitalization | 0.92 → 1.00 | 0.88 → 0.96 | 0.12 (0.03, 0.24) | 0.19 / 0.01 / 0.80 | high → high |
| lgbtq/samesexmarriage | 0.97 → 0.99 | 0.88 → 0.91 | 0.03 (−0.22, 0.22) | 0.24 / 0.13 / 0.64 | high → high |
| lgbtq/publicunderstanding | 1.00 → 1.00 | 0.95 → 0.95 | 0.12 (0.09, 0.34) | 0.31 / 0.13 / 0.56 | high → high |

Notes:

- Every v2 axis stays `calibrated` (AUC ≥ 0.78). Six move from medium to high confidence, and one,
  pensionreformtransparency, moves from high to medium. On test it scored the same under A as under v1 (AUC 1.0 on 9
  people), so there was no reason to pin it.
- Several bands are zero-width (neutral_from = neutral_to), for example defencebudget. The fit picks the narrowest
  optimal band, and the neutrals spread across the cut. The UI then shows a line with no band, which is acceptable.
- `one_sided_pro` and `unclear` were judged on v1 x. They only matter for axes that move, and every v2 axis was already
  `calibrated`, so none of those statuses changes. Whether some `one_sided_pro` axes would gain a con side with
  contrastive text is a separate question; they have no v2 text yet.

Reproduce (from `data/`, mirror read-only):

```bash
export TOPIC_SCALING_MIRROR=/Users/kenchan/projects/kokkai_analysis/s3_mirror/kokkai-doc
E=../s3_mirror/.topic-scaling/experiments
../.venv-topic-scaling/bin/python -m topic_scaling.experiments.preview_v2 --no-embed
(cd .. && .venv-topic-scaling/bin/python data/axis/midpoints/fit.py data/axis/midpoints s3_mirror/.topic-scaling/experiments/ideology.v2-preview.json.gz s3_mirror/.topic-scaling/experiments/fit.v2-preview.json)
../.venv-topic-scaling/bin/python -m topic_scaling.experiments.merge_v2_fit $E/fit.v2-preview.json $E/ideology.v2-preview.json.gz --out axis/midpoints.json
```

## The switch (needs Ken; it publishes to the shared bucket, which prod reads)

1. Merge PR #140 into `dev`, then `dev` → `prd`, and pull the main checkout. With the flag unset, nothing changes:
   the next scheduled run publishes the same axes and midpoints.
2. In the main checkout, add `TOPIC_SCALING_REFERENCE_VERSION=v2` to `data/.env`.
3. Run `embed`, then `project`, from `data/`. `embed` adds the 22 v2 reference vectors (local, about a minute, free),
   and `project` writes and uploads `ideology.json.gz`. Without `embed` first, `project` skips the v2 axes because it
   finds no reference vectors.
   ```bash
   ../.venv-topic-scaling/bin/python -m topic_scaling embed
   ../.venv-topic-scaling/bin/python -m topic_scaling project
   ```
   Or wait for the next `all` run, which runs both. No paid API calls: summaries are unchanged.
4. Check the log for `no v2 midpoint` warnings (there should be none). On the site, check 防衛予算の増額 for
   住吉寛紀 (should be on the pro side) and the 立場 bars.
5. Announce the shift in the publish Slack message, as the sarashina switch did. Every x on 22 axes moves (ρ vs old
   0.4–0.9), so people's positions and the 立場 bars change.

Rollback: remove the line from `data/.env` and rerun `project`. The v1 caches and midpoints are untouched.

## Not done here (follow-ups)

- Rewrite the v2 text for the two pinned axes, and a second pass on 原発廃止と再エネ (9/47 wrong on test), reading
  dev summaries only.
- v2 text for the 36 `one_sided_pro` / `unclear` axes, checked against their labels.
- Direct LLM stance scoring, if 12.5 % on test is still too high (spec §7). It is paid, so it needs a budget.
