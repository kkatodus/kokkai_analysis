# Scaling axis accuracy: contrastive reference speeches + per-sub-topic text

Status: **in-progress**. The experiment is done; results are in [RESULTS.md](RESULTS.md): v2 contrastive references cut the test wrong-side rate from 18.4 % to 12.5 %, and per-sub-topic points do not help. Adoption was approved on 2026-12-03 and is built behind a flag, default off, with the refit v2 midpoints; the switch is in [ADOPTION.md](ADOPTION.md) and needs Ken.

Related: [topic-scaling-refresh](../topic-scaling-refresh/README.md) (the pipeline this changes), [axis midpoints](../../data/axis/midpoints/README.md) (hand labels used here as ground truth), [stance-summaries-panel](../stance-summaries-panel/README.md). Guides: [RESEARCHER.md](../../docs/agents/RESEARCHER.md), [DATA-PIPELINES.md](../../docs/agents/DATA-PIPELINES.md).

## 1. Problem

On the 1D ideology axes, a politician's position often contradicts their own stance summary. Ken found this reading summaries on the defence axes (2026-12-02), and the hand labels confirm it is systematic:

- **住吉寛紀 (維新, person 689), 防衛予算の増額:** every summary run opens with 「防衛費の増額自体には賛成」, and the hand label is **pro**. Yet x = −0.09, below the calibrated midpoint 0.213, so the site shows him on the 反対 side. He objects only to financing it with tax.
- **横沢高徳 (立憲, person 4542), same axis:** 「必要な防衛関係費の確保自体には反対しない」, critical of financing and allocation (label **con**, which is correct). But x = −0.64, the 1st percentile of the whole Diet, further out than the 共産 mean (−0.10). Most of his defence summary is about food security, farming and child budgets.
- Across all 24 calibrated axes, **243 of 1,463 hand-labelled pro/con stances (16.6 %) sit on the wrong side of the midpoint.** Worst: 原発廃止と再エネ 28 %, マイナンバー義務化 26 %, 原発再稼働 26 %, 消費税 25 %, 防衛予算の増額 22 %, 集団的自衛権 20 %. Full table: [BASELINE.md](BASELINE.md).
- Other defence examples: 野間健 (pro, 2nd percentile on 防衛予算), 宗清皇一 (自民, pro, 7th), 木内孝胤 (pro, 7th on 集団的自衛権), 舟山康江 (con, 95th on 集団的自衛権), 青木愛 (con, 89th on 自衛隊の憲法明記).

### Why it happens (diagnosis, 2026-12-02)

`x = (e_p − mid) · (e_for − e_against) / |e_for − e_against|` (`data/topic_scaling/project.py`, method in topic-scaling-refresh §4.6).

1. **Embeddings encode subject matter much more strongly than stance.** 「増額自体には賛成」 and 「反対しない」 barely move a vector. `x` therefore measures which *aspects* a person talks about.
2. **The reference speeches differ in topic, not only in stance.** In `data/axis/防衛/examples/防衛予算の増額_example_speeches.json`, the *pro* speeches are about ミサイル防衛・サイバー・先端技術・日米同盟, and the *con* speeches about 社会保障や教育予算の圧迫・復興資金・増税. The axis direction is "talks about weapons and technology" versus "talks about money". Anyone who discusses financing, including pro-increase/anti-tax members (住吉, 維新 generally), is pushed to con. 共産 talks in weapons vocabulary (敵基地攻撃, ミサイル), so it lands *less* con than 横沢.
3. **One vector per (person, topic) is reused for every sub-topic.** `embed.person_vector` mean-pools the embeddings of the whole topic summary. 横沢's food-security and child-budget bullets are in the vector placed on 防衛予算の増額.

Option "score stance directly with an LLM" was also discussed and is **out of scope here**; this spec tests the two cheaper fixes first, as Ken asked.

## 2. Goal

Measure how much two changes improve agreement with the hand labels, alone and together, before anything ships:

- **A. Contrastive reference speeches:** rewrite each sub-topic's for/against examples so both sides cover the *same aspects* in the *same vocabulary* and differ only in stance.
- **B. Per-sub-topic person text:** embed only the parts of a person's topic summary that concern the sub-topic, instead of the whole topic summary.
- **A+B** combined.

Output: a results report and a recommendation. Adopting a variant in the monthly job is a **separate step that needs Ken's OK** (§6).

## 3. Experiments

### 3.0 Evaluation harness (build first)

An offline script, e.g. `data/topic_scaling/experiments/axis_eval.py`. It is not wired into `python -m topic_scaling`.

- **Inputs, read-only:**
  - summaries in `s3_mirror/.topic-scaling/summaries/{person_id}/{TopicEn}/summary.json` (3 runs per pair, `summaries[]`);
  - cached person vectors in `s3_mirror/.topic-scaling/embeddings/sbintuitions_sarashina-embedding-v2-1b/{TopicEn}/{person_id}.npz`;
  - reference vectors in `…/{TopicEn}/refs/{sub}.npz`;
  - axes and keywords in `data/axis/{topic_jp}/{topic_jp}_axis.json`;
  - labels in `data/axis/midpoints/labels/{topic}.json`;
  - the served file `s3_mirror/kokkai-doc/ideology/ideology.json.gz` for the baseline.
- **Embedder:** `sbintuitions/sarashina-embedding-v2-1b` via `topic_scaling.embed.Embedder` in `.venv-topic-scaling` (MPS). It runs locally, at no API cost. Keep the same model, so the variants are compared only on what this spec changes.
- **Variant x:** use the same projection formula as `project.py`. Apply the same keyword gate (`on_axis`) so the person sets match.
- **Metrics per sub-topic and overall,** on labelled `pro`/`con` people (ignore `neutral`/`na`, as `fit.py` does):
  - **AUC** of x for pro vs con. It needs no midpoint, so it is the primary metric.
  - **Wrong-side rate** after refitting the midpoint with `data/axis/midpoints/fit.py` logic on the dev split, scored on the test split.
  - **Canaries:** x and percentile for 住吉 (689), 横沢 (4542), 野間健, 宗清皇一, 木内孝胤, 舟山康江, 青木愛 on their axes.
  - **Sanity checks, not scored:** party means per axis, and Spearman ρ against the baseline x. A very low ρ means the axis now measures something else, so look at it.
- **Leakage guard:**
  - Split labelled people into **dev** (about 60 %) and **test** (about 40 %) by a fixed hash of `person_id`, stratified per topic.
  - Reference rewriting (A) and the extraction rules (B) may be tuned while looking at dev summaries only. Report headline numbers on **test**.
  - Never paste labelled people's summaries into reference speeches.
- **Baseline reproduction:** the harness must reproduce BASELINE.md (AUC per axis, 243/1,463 wrong side) from the cached vectors before testing any variant.

### 3.1 A: contrastive reference speeches

For each sub-topic axis (start with the 3 defence axes plus the six worst in BASELINE.md, then all calibrated ones):

1. **List the aspects people actually raise on this sub-topic.** Use dev-split summaries that pass the keyword gate. For 防衛予算の増額: need and scale, financing (増税・国債・決算剰余金・復興特別所得税), what is bought (ミサイル・サイバー・装備), transparency of the 43兆円, crowding-out of social budgets, SDF personnel pay, and the domestic defence industry.
2. **Write paired speeches:** for each aspect, one pro and one con speech in the same vocabulary, so the aspect mix is identical on both sides. Include the hard cases explicitly:
   - **pro:** 「増額には賛成だが増税には反対」 (for the increase, against a tax rise to pay for it);
   - **con:** 「必要性は認めるが規模と優先順位に反対」 (accepts the need, opposes the scale and priority).

   Follow `labels/defence.json → axis_notes` for how each axis is read; the labels were made against that reading.
3. **Match the format of the real summaries:** numbered 「１．…」 headings with ・bullets, Claude-style plain Japanese, and similar length. The current examples are older GPT-style Markdown (`**…**`), which adds a style difference of its own.
4. **Store them next to the current files** as `examples/{sub}_example_speeches.v2.json`, same schema (`{"pro": {"opinions": [...]}, "con": {...}}`). Do not overwrite the current files during the experiment.
5. **Writing method:** have Claude write them inside the session, which costs nothing. **Do not call a paid API** (Gemini or Anthropic batch) without a budget figure from Ken; see memory "ask before spending".

Check A by: AUC per axis vs baseline, then the canaries. 住吉 should move to the pro side of 防衛予算 without hand-tuning for him; he is a test-split check only if the hash puts him there. Note which split he falls in.

### 3.2 B: per-sub-topic person text

Turn each person's topic summary into a sub-topic text before embedding:

1. Split each of the 3 summary runs into its numbered points (heading plus its ・bullets).
2. Keep the points whose text contains one of the sub-topic's `keywords` from the axis file. Optionally add a short per-axis extra word list, kept in the experiment config, not the axis file.
3. Embed the kept points (mean over points, then over runs). If a run keeps nothing, drop that run. If all runs keep nothing, the person is off-axis (same outcome as the keyword gate today).
4. Variant B2 (optional): weight points by keyword hits, or embed the whole kept block as one text. Report whichever does better on dev.

This uses existing summaries only, so it needs no new LLM calls. Re-summarising per sub-topic (a new prompt, about 2,000 people × 55 sub-topics) would be paid. It is **out of scope** unless Ken approves a budget after seeing B's result.

### 3.3 A+B

Run the B person vectors against the A reference vectors, with the same metrics.

## 4. Deliverables

- `data/topic_scaling/experiments/axis_eval.py` (harness) and any helper for B, with a short README or docstring on how to rerun.
- `data/axis/{topic_jp}/examples/*_example_speeches.v2.json` for the axes covered.
- `specs/scaling-axis-accuracy/RESULTS.md` containing:
  - per-axis tables of baseline vs A vs B vs A+B (test AUC and wrong-side rate), with dev numbers alongside;
  - a canary table;
  - for each of the 7 canaries, one paragraph quoting the relevant summary lines next to the old and new x;
  - axes that got worse, and why;
  - a recommendation.
- Run these unit tests: `data/topic_scaling/tests` still passes, plus a small test for the point splitter in B.
- A review-only PR into `dev`: code, v2 example files and RESULTS.md. Do not change the default pipeline behaviour.

## 5. Constraints

- Work in a worktree off `origin/dev`, for example `../kokkai_analysis-scaling-axis-accuracy`, where this spec was written. Never edit the main checkout `/Users/kenchan/projects/kokkai_analysis`: it is the prd mirror that runs the launchd jobs. Never commit `data/NOTES.MD`, and `git add` explicit paths only.
- Read-only on `s3_mirror/` and `s3_mirror/.topic-scaling/`. Write experiment caches to a separate directory, such as the scratchpad or `s3_mirror/.topic-scaling/experiments/`, never into `embeddings/` or `summaries/`.
- No S3 upload, no new `ideology.json.gz`, no change to `midpoints.json`, and no paid API calls without Ken's budget figure.

## 6. If a variant wins (later, with Ken's OK)

Done for A on 2026-12-03; see [ADOPTION.md](ADOPTION.md). The flag is the env var `TOPIC_SCALING_REFERENCE_VERSION`, and v2 midpoints are stored as a `v2` block per axis in midpoints.json. B was not adopted, so `person_text` and the 2D question below do not arise.

- Put the change behind config flags: `reference_version: v2`, `person_text: subtopic_points`. Default off until Ken switches it on.
- **Recalibrate midpoints:** all x values move, so `midpoints.json` becomes invalid. Re-label the new quantile samples, or re-fit using the existing labels, which stay valid because they come from the summaries, not from x. Then re-check the `one_sided_pro` and `unclear` statuses.
- **2D UMAP:** with B there are per-sub-topic vectors. Decide whether the scatter uses them or stays on topic vectors.
- **Announce the shift** in the publish Slack message, as the sarashina switch did.

## 7. Open questions

- Should the "neutral" label count in the scoring, for example as an ordinal Spearman over con < neutral < pro? It is reported separately at first.
- `foodsecurity` is labelled *ill-defined con* in `axis_notes`. Should it be rewritten under A, or marked one-sided?
- If A+B still leaves more than 10 % on the wrong side, revisit direct LLM stance scoring (the deferred option).
