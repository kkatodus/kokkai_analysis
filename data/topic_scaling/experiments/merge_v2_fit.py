"""Add v2 midpoints to midpoints.json from a fit on the v2 preview (specs/scaling-axis-accuracy §6).

	python3 -m topic_scaling.experiments.merge_v2_fit <fit.v2.json> <preview ideology.json.gz> [--out PATH]   (from data/)

For every axis the preview changed, writes entry["v2"] = {midpoint, neutral_from, neutral_to, confidence, ...} into a
copy of data/axis/midpoints.json; top-level (v1) fields are untouched, so the v1 site is unaffected. project.py reads
the "v2" block only for axes on v2 references. Confidence follows the midpoints README: high when AUC >= 0.88 and
agreement >= 0.8, else medium; an axis whose v2 AUC falls below 0.78 gets no v2 block (it would be `unclear`).
Default output: <repo>/s3_mirror/.topic-scaling/experiments/midpoints.v2-candidate.json (review, then copy over).
"""
from __future__ import annotations

import argparse
import gzip
import json
import sys
from datetime import date
from pathlib import Path

from ..config import DATA_DIR, REPO_ROOT

KEYS = ("midpoint", "neutral_from", "neutral_to", "midpoint_ci90", "auc", "agreement", "counts")


def v2_block(fit: dict) -> dict | None:
	if fit.get("auc") is None or "midpoint" not in fit or fit["auc"] < 0.78:
		return None
	b = {k: fit[k] for k in KEYS}
	b["auc"] = round(b["auc"], 3)
	b["confidence"] = "high" if fit["auc"] >= 0.88 and fit["agreement"] >= 0.8 else "medium"
	below, above = fit["pct_below_neutral"], fit["pct_above_neutral"]
	b.update({"pct_con_side": below, "pct_neutral": round(max(0.0, 1 - below - above), 3), "pct_pro_side": above})
	return b


def merge(midpoints: dict, fit: dict, changed: list) -> tuple[dict, list]:
	out = json.loads(json.dumps(midpoints))
	dropped = []
	for key in changed:
		topic, sub = key.split("/")
		entry = out["topics"].get(topic, {}).get(sub)
		if entry is None:
			continue
		block = v2_block(fit.get(key, {}))
		if block is None:
			entry.pop("v2", None)
			dropped.append(key)
		else:
			entry["v2"] = block
	return out, dropped


def main(argv=None) -> int:
	ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
	ap.add_argument("fit")
	ap.add_argument("preview")
	ap.add_argument("--midpoints", default=str(DATA_DIR / "axis" / "midpoints.json"))
	ap.add_argument("--out", default=str(REPO_ROOT / "s3_mirror" / ".topic-scaling" / "experiments" / "midpoints.v2-candidate.json"))
	args = ap.parse_args(argv)
	fit = json.loads(Path(args.fit).read_text(encoding="utf-8"))
	with gzip.open(args.preview, "rt", encoding="utf-8") as f:
		preview = json.load(f)["preview"]
	midpoints = json.loads(Path(args.midpoints).read_text(encoding="utf-8"))
	out, dropped = merge(midpoints, fit, preview["changed_axes"])
	out["v2_method"] = (f"{date.today().isoformat()}: v2 blocks refitted with midpoints/fit.py on the same hand labels, "
		f"x from the v2 contrastive references (ideology preview of {preview.get('source_generated_at')}).")
	Path(args.out).write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
	print(f"v2 blocks on {len(preview['changed_axes']) - len(dropped)} axes; none for {dropped or 'no axis'}; wrote {args.out}")
	return 0


if __name__ == "__main__":
	sys.exit(main())
