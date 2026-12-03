# topic_scaling experiments

Offline experiments on the 1D ideology axes. Nothing here is wired into `python -m topic_scaling`, and nothing writes to
the production state (`embeddings/`, `summaries/`) or to S3.

## axis_eval.py: hand-label evaluation of axis variants

Spec: [specs/scaling-axis-accuracy](../../../specs/scaling-axis-accuracy/README.md). Results: `RESULTS.md` beside it.

```bash
cd data
TOPIC_SCALING_MIRROR=/path/to/s3_mirror/kokkai-doc \
  ../.venv-topic-scaling/bin/python -m topic_scaling.experiments.axis_eval \
  --variants baseline,A,B,B2,AB          # columns of the printed table
  # --topics defence,nuclear             # subset
  # --no-embed                           # cached vectors only (baseline reproduction needs no model)
  # --b0-topics defence                  # topics for the all-points control (embeds every point)
```

- `TOPIC_SCALING_MIRROR` points at a mirror with `ideology/ideology.json.gz`; the state dir defaults to its sibling
  `.topic-scaling/` (summaries, cached production embeddings; read only).
- Experiment caches (point embeddings, v1/v2 reference vectors) go to `--cache`, default
  `<repo>/s3_mirror/.topic-scaling/experiments/` (gitignored). The first full run embeds ~60k summary points with
  sarashina on MPS (~25 min on an M-series Mac); later runs reuse the cache.
- Output: a markdown table on stdout and the full result JSON (per axis, per variant: AUC dev/test/all, dev-fitted
  midpoint and test wrong-side count, in-sample wrong side, Spearman ρ vs baseline, party means; canaries) at
  `<cache>/results.json`.

Variants:

| name | person vector | references |
|---|---|---|
| baseline | cached topic-wide summary embedding (what the site uses) | v1 `examples/*_example_speeches.json` |
| A | same | v2 `examples/*_example_speeches.v2.json` (contrastive) |
| B | mean over the summary points that mention an axis keyword (per run, then over runs) | v1 |
| B2 | as B, points weighted by number of keyword hits | v1 |
| B0 | mean over all points (control: point splitting without selection) | v1 |
| AB | as B | v2 |

All variants use the projection in `project.py` and the same people per axis (those the served file places on it).
`extra_keywords.json` (optional, `{topic: {sub_topic: [words]}}`) adds experiment-only keywords for B.

Leakage guard: labelled people are split per topic, 60 % dev / 40 % test, by `sha1("scaling-axis-accuracy:{topic}:{pid}")`.
Tune references and extraction on dev only; headline numbers are on test.

`points.py` holds the point splitter (`split_points`) and keyword selection; tests in `tests/test_axis_eval.py`.

## preview_v2.py, merge_v2_fit.py: refit midpoints for the v2 references

`preview_v2` writes the served ideology file with v2 1D x (cache dir, never uploaded); `fit.py` fits it; `merge_v2_fit`
writes the result as `v2` blocks into midpoints.json. Commands and the switch: [ADOPTION.md](../../../specs/scaling-axis-accuracy/ADOPTION.md).
