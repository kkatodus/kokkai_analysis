"""Preview the served ideology file as it would look with TOPIC_SCALING_REFERENCE_VERSION=v2, for refitting
midpoints before switching the pipeline over (specs/scaling-axis-accuracy §6). Run from data/:

	TOPIC_SCALING_MIRROR=/path/to/s3_mirror/kokkai-doc \\
	../.venv-topic-scaling/bin/python -m topic_scaling.experiments.preview_v2 [--out PATH]

Takes the served ideology.json.gz and, for every axis that would use v2 references (a .v2.json exists and the axis
entry does not pin v1), recomputes the 1D x of the same people with the cached person vectors and the v2 reference
vectors. Only `1d` changes; `2d` and the axis texts are copied as they are, so the file is for midpoints/fit.py and
review, never for upload. Writes to --out (default <repo>/s3_mirror/.topic-scaling/experiments/ideology.v2-preview.json.gz).
Then: python3 data/axis/midpoints/fit.py data/axis/midpoints <preview file> <out fit.json>   (from the repo root)
"""
from __future__ import annotations

import argparse
import gzip
import json
import logging
import os
import sys
from pathlib import Path

import numpy as np

from ..config import REPO_ROOT, load_axes, load_config, load_topics
from .axis_eval import Vectors, project

log = logging.getLogger("topic_scaling.experiments.preview_v2")


def main(argv=None) -> int:
	ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
	default_cache = os.environ.get("AXIS_EVAL_CACHE", str(REPO_ROOT / "s3_mirror" / ".topic-scaling" / "experiments"))
	ap.add_argument("--cache", default=default_cache)
	ap.add_argument("--out", help="default: <cache>/ideology.v2-preview.json.gz")
	ap.add_argument("--no-embed", action="store_true", help="use cached v2 reference vectors only")
	args = ap.parse_args(argv)
	logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
	cfg = load_config()
	topics = {t.slug: t for t in load_topics(cfg.topics_file) if t.scalable}
	with gzip.open(cfg.ideology_dir / "ideology.json.gz", "rt", encoding="utf-8") as f:
		doc = json.load(f)
	vec = Vectors(cfg, Path(args.cache), embed=not args.no_embed)
	changed, kept = [], []
	for t in doc["data"]:
		topic = topics.get(t["topic"])
		if topic is None:
			continue
		subs = {s.slug: s for s in load_axes(cfg.axis_dir, topic, "v2")}
		for st in t["sub_topics"]:
			sub = subs.get(st["sub_topic"])
			key = f"{t['topic']}/{st['sub_topic']}"
			if sub is None or sub.reference_version != "v2":
				kept.append(key)
				continue
			people = [p for p in st["1d"]["data"] if p["person_id"]]
			E = np.vstack([vec.topic_vector(topic, p["person_id"]) for p in people])
			x = project(E, *vec.refs_v2(sub))
			for p, xi in zip(people, x.tolist()):
				p["x"] = xi
			st["axis"] = {k: v for k, v in st["axis"].items() if k not in ("midpoint", "neutral_from", "neutral_to", "confidence")}
			st["axis"]["reference_version"] = "v2"
			changed.append(key)
	doc["preview"] = {"reference_version": "v2", "source_generated_at": doc.get("generated_at"),
		"changed_axes": changed, "note": "1d x only; not for upload"}
	out = Path(args.out or Path(args.cache) / "ideology.v2-preview.json.gz")
	out.parent.mkdir(parents=True, exist_ok=True)
	with gzip.open(out, "wt", encoding="utf-8") as f:
		json.dump(doc, f, ensure_ascii=False)
	print(f"v2 on {len(changed)} axes, unchanged {len(kept)} ({', '.join(kept)}); wrote {out}")
	return 0


if __name__ == "__main__":
	sys.exit(main())
