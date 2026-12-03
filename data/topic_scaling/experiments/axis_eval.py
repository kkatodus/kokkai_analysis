"""Offline evaluation of 1D ideology axes against the hand labels (spec: specs/scaling-axis-accuracy).

Not part of `python -m topic_scaling`; it changes nothing the pipeline reads. Run from data/:

	TOPIC_SCALING_MIRROR=/path/to/s3_mirror/kokkai-doc \\
	../.venv-topic-scaling/bin/python -m topic_scaling.experiments.axis_eval [--topics defence,nuclear] [--no-embed]

Inputs (read-only): stance summaries and cached embeddings under the state dir (`.topic-scaling/`), the served
`ideology/ideology.json.gz`, axis files + reference speeches in data/axis, hand labels in data/axis/midpoints/labels,
midpoints in data/axis/midpoints.json. Writes only to --cache (default <repo>/s3_mirror/.topic-scaling/experiments).

Variants (all use the project.py projection and keep the same people the keyword gate puts on each axis):
	baseline  topic-wide person vector (cached) × v1 reference speeches (cached)          = what the site shows
	A         topic-wide person vector          × v2 reference speeches (*.v2.json)       contrastive references
	B         sub-topic points vector           × v1 reference speeches                    per-sub-topic text
	B2        as B, points weighted by keyword hits
	B0        mean of all points (no selection) × v1, a control for "points vs whole text" (--b0-topics only)
	AB        sub-topic points vector           × v2 reference speeches

Metrics on labelled pro/con people (neutral/na ignored except in the midpoint fit, as in midpoints/fit.py):
	AUC of x for pro vs con (dev, test, all); wrong side of a midpoint refitted on dev, scored on test;
	in-sample wrong side (midpoint fitted on all labels); canaries; Spearman ρ against baseline; party means.
Leakage guard: labelled people are split per topic into dev (60 %) and test (40 %) by a fixed hash of
	(topic, person_id). Tune references / extraction on dev only; report test.
"""
from __future__ import annotations

import argparse
import gzip
import hashlib
import json
import logging
import os
import sys
from collections import defaultdict
from pathlib import Path
from typing import Dict, List, Optional, Sequence, Tuple

import numpy as np

from ..config import REPO_ROOT, SubTopic, Topic, load_axes, load_config, load_topics
from ..state import read_json
from .points import keyword_hits, select_points, split_points

log = logging.getLogger("topic_scaling.axis_eval")

HERE = Path(__file__).resolve().parent
EXTRA_KEYWORDS_FILE = HERE / "extra_keywords.json"
SPLIT_SALT = "scaling-axis-accuracy"
DEV_SHARE = 0.6
CANARIES = {  # person_id: name
	689: "住吉寛紀", 4542: "横沢高徳", 1651: "野間健", 3189: "宗清皇一", 3087: "木内孝胤", 4540: "舟山康江", 5710: "青木愛",
}
VARIANTS = ("baseline", "A", "B", "B2", "B0", "AB")


# --- labels, split, fit ---

def load_labels(axis_dir: Path, topic_slug: str) -> Dict[int, Dict[str, str]]:
	path = axis_dir / "midpoints" / "labels" / f"{topic_slug}.json"
	if not path.exists():
		return {}
	with open(path, encoding="utf-8") as f:
		return {int(pid): lab for pid, lab in json.load(f)["labels"].items()}


def split_of(topic_slug: str, pids: Sequence[int], dev_share: float = DEV_SHARE) -> Dict[int, str]:
	"""dev/test per person, stratified per topic: sort by a fixed hash, the first `dev_share` are dev."""
	order = sorted(pids, key=lambda p: hashlib.sha1(f"{SPLIT_SALT}:{topic_slug}:{p}".encode()).hexdigest())
	n_dev = int(round(dev_share * len(order)))
	return {p: ("dev" if i < n_dev else "test") for i, p in enumerate(order)}


def auc(pts: Sequence[Tuple[float, str]]) -> Optional[float]:
	p = [x for x, l in pts if l == "pro"]
	n = [x for x, l in pts if l == "con"]
	if not p or not n:
		return None
	p, n = np.array(p)[:, None], np.array(n)[None, :]
	return float(((p > n).sum() + 0.5 * (p == n).sum()) / (p.size * n.size))


def fit_midpoint(pts: Sequence[Tuple[float, str]]) -> Optional[float]:
	"""midpoints/fit.py's 3-zone ordinal fit (narrowest band among optimal ones); returns (a + b) / 2."""
	pts = [(x, l) for x, l in pts if l in ("pro", "con", "neutral")]
	if not any(l == "pro" for _, l in pts) or not any(l == "con" for _, l in pts):
		return None
	xs = np.array([x for x, _ in pts])
	labs = np.array([l for _, l in pts])
	u = np.unique(xs)
	cuts = np.concatenate([[u[0] - 1e-6], (u[:-1] + u[1:]) / 2, [u[-1] + 1e-6]])
	# zone per (cut index) for a vectorised cost: con if x < a, pro if x >= b
	best = None
	is_pro, is_con, is_neu = labs == "pro", labs == "con", labs == "neutral"
	for i, a in enumerate(cuts):
		below = xs < a
		for b in cuts[i:]:
			above = xs >= b
			mid = ~below & ~above
			c = (1.0 * (is_pro & below).sum() + 1.0 * (is_con & above).sum()
				+ 0.5 * ((is_neu & (below | above)).sum() + ((is_pro | is_con) & mid).sum()))
			key = (c, b - a)
			if best is None or key < best[0]:
				best = (key, a, b)
	_, a, b = best
	return float((a + b) / 2)


def wrong_side(pts: Sequence[Tuple[float, str]], midpoint: float) -> Tuple[int, int]:
	pc = [(x, l) for x, l in pts if l in ("pro", "con")]
	wrong = sum(1 for x, l in pc if (l == "pro" and x < midpoint) or (l == "con" and x >= midpoint))
	return wrong, len(pc)


def spearman(a: np.ndarray, b: np.ndarray) -> float:
	ra, rb = np.argsort(np.argsort(a)), np.argsort(np.argsort(b))
	return float(np.corrcoef(ra, rb)[0, 1]) if len(a) > 2 else float("nan")


# --- vectors ---

def project(E: np.ndarray, pro: np.ndarray, con: np.ndarray) -> np.ndarray:
	"""Same as project.py: against reference at -1, for at +1."""
	axis = pro - con
	norm2 = float(axis @ axis) or 1.0
	return 2 * ((E - (pro + con) / 2) @ axis) / norm2


def v2_examples_path(sub: SubTopic) -> Path:
	name = sub.examples_path.name
	return sub.examples_path if name.endswith(".v2.json") else sub.examples_path.with_name(name.replace(".json", ".v2.json"))


def read_examples(path: Path) -> Dict[str, List[str]]:
	with open(path, encoding="utf-8") as f:
		d = json.load(f)
	out = {}
	for side in ("pro", "con"):
		block = d.get(side) or {}
		texts = block.get("opinions") if isinstance(block, dict) else block
		out[side] = [t for t in (texts or []) if isinstance(t, str) and t.strip()]
		if not out[side]:
			raise ValueError(f"{path}: no {side} example speeches")
	return out


class Vectors:
	"""Embeddings: cached production ones (read-only) plus this experiment's own cache."""

	def __init__(self, cfg, cache: Path, embed: bool):
		self.cfg = cfg
		self.cache = cache
		self.embed_allowed = embed
		self._embedder = None
		self._points: Dict[str, Dict[str, np.ndarray]] = {}

	@property
	def embedder(self):
		if self._embedder is None:
			if not self.embed_allowed:
				raise RuntimeError("embedding needed but --no-embed was given")
			from ..embed import Embedder
			self._embedder = Embedder(self.cfg.embed_model, batch_size=32)
		return self._embedder

	def prod_dir(self, topic: Topic) -> Path:
		return self.cfg.state_dir / "embeddings" / self.cfg.embed_slug / topic.name_en

	def topic_vector(self, topic: Topic, pid: int) -> Optional[np.ndarray]:
		path = self.prod_dir(topic) / f"{pid}.npz"
		if not path.exists():
			return None
		return np.load(path, allow_pickle=False)["embedding"].astype(np.float64)

	def refs_v1(self, sub: SubTopic) -> Optional[Tuple[np.ndarray, np.ndarray]]:
		path = self.prod_dir(sub.topic) / "refs" / f"{sub.slug}.npz"
		ex_hash = hashlib.sha1(sub.examples_path.read_bytes()).hexdigest()
		if path.exists():
			z = np.load(path, allow_pickle=False)
			if str(z["examples_hash"]) == ex_hash:
				return z["pro"].astype(np.float64), z["con"].astype(np.float64)
			log.warning("%s: cached v1 refs are stale; re-embedding into the experiment cache", sub.key)
		return self._refs(sub, sub.examples_path, "v1")

	def refs_v2(self, sub: SubTopic) -> Optional[Tuple[np.ndarray, np.ndarray]]:
		path = v2_examples_path(sub)
		return self._refs(sub, path, "v2") if path.exists() else None

	def _refs(self, sub: SubTopic, path: Path, tag: str) -> Tuple[np.ndarray, np.ndarray]:
		ex_hash = hashlib.sha1(path.read_bytes()).hexdigest()
		out = self.cache / "refs" / sub.topic.name_en / f"{sub.slug}.{tag}.npz"
		if out.exists():
			z = np.load(out, allow_pickle=False)
			if str(z["examples_hash"]) == ex_hash:
				return z["pro"].astype(np.float64), z["con"].astype(np.float64)
		ex = read_examples(path)
		pro, con = self.embedder.mean(ex["pro"]), self.embedder.mean(ex["con"])
		out.parent.mkdir(parents=True, exist_ok=True)
		np.savez(out, pro=pro, con=con, examples_hash=np.array(ex_hash))
		return pro.astype(np.float64), con.astype(np.float64)

	# point embeddings, keyed by sha1 of the point text, one file per topic
	def _points_path(self, topic: Topic) -> Path:
		return self.cache / "points" / self.cfg.embed_slug / f"{topic.name_en}.npz"

	def points(self, topic: Topic) -> Dict[str, np.ndarray]:
		if topic.name_en not in self._points:
			path = self._points_path(topic)
			d: Dict[str, np.ndarray] = {}
			if path.exists():
				z = np.load(path, allow_pickle=False)
				d = {h: v for h, v in zip(z["hashes"].tolist(), z["vecs"])}
			self._points[topic.name_en] = d
		return self._points[topic.name_en]

	def _save_points(self, topic: Topic) -> None:
		d = self._points[topic.name_en]
		path = self._points_path(topic)
		path.parent.mkdir(parents=True, exist_ok=True)
		tmp = path.with_suffix(".tmp.npz")
		np.savez(tmp, hashes=np.array(list(d.keys())), vecs=np.vstack(list(d.values())).astype(np.float32))
		tmp.replace(path)

	def ensure_points(self, topic: Topic, texts: Sequence[str], chunk: int = 2048) -> None:
		d = self.points(topic)
		todo = sorted({t for t in texts if text_hash(t) not in d}, key=len)
		if not todo:
			return
		log.info("%s: embedding %d new points", topic.name_en, len(todo))
		for i in range(0, len(todo), chunk):
			batch = todo[i:i + chunk]
			vecs = self.embedder.encode(batch)
			for t, v in zip(batch, vecs):
				d[text_hash(t)] = v
			self._save_points(topic)
			log.info("%s: %d/%d points embedded", topic.name_en, min(i + chunk, len(todo)), len(todo))


def text_hash(text: str) -> str:
	return hashlib.sha1(text.encode("utf-8")).hexdigest()


def run_points(summary: dict) -> List[List[str]]:
	return [split_points(s) for s in summary.get("summaries") or []]


def points_vector(runs: List[List[str]], keywords: Sequence[str], pv: Dict[str, np.ndarray],
		weighted: bool = False, select: bool = True) -> Optional[np.ndarray]:
	"""Mean over kept points within each run, then over runs that kept anything. None when no run kept a point."""
	per_run = []
	for pts in runs:
		kept = select_points(pts, keywords) if select else list(pts)
		if not kept:
			continue
		V = np.vstack([pv[text_hash(p)] for p in kept]).astype(np.float64)
		if weighted and keywords:
			w = np.array([keyword_hits(p, keywords) for p in kept], dtype=np.float64)
			per_run.append((V * w[:, None]).sum(0) / w.sum())
		else:
			per_run.append(V.mean(0))
	return np.mean(per_run, axis=0) if per_run else None


# --- main evaluation ---

def load_extra_keywords() -> Dict[str, Dict[str, List[str]]]:
	if EXTRA_KEYWORDS_FILE.exists():
		with open(EXTRA_KEYWORDS_FILE, encoding="utf-8") as f:
			return {k: v for k, v in json.load(f).items() if not k.startswith("_")}
	return {}


def evaluate(args) -> dict:
	cfg = load_config()
	topics = {t.slug: t for t in load_topics(cfg.topics_file) if t.scalable}
	with open(cfg.axis_dir / "midpoints.json", encoding="utf-8") as f:
		midpoints = json.load(f)["topics"]
	with gzip.open(cfg.ideology_dir / "ideology.json.gz", "rt", encoding="utf-8") as f:
		served = {t["topic"]: {s["sub_topic"]: s for s in t["sub_topics"]} for t in json.load(f)["data"]}
	extra = load_extra_keywords()
	vec = Vectors(cfg, Path(args.cache), embed=not args.no_embed)
	only = set(args.topics.split(",")) if args.topics else None
	b0_topics = set(args.b0_topics.split(",")) if args.b0_topics else set()

	result = {"axes": {}, "canaries": [], "split": {}}
	for slug, subs_mid in midpoints.items():
		if only and slug not in only:
			continue
		calibrated = [s for s, e in subs_mid.items() if e.get("status") == "calibrated"]
		if not calibrated or slug not in topics:
			continue
		topic = topics[slug]
		subs = {s.slug: s for s in load_axes(cfg.axis_dir, topic) if s.slug in calibrated}
		labels = load_labels(cfg.axis_dir, slug)
		split = split_of(slug, sorted(labels))
		result["split"][slug] = {"dev": sum(v == "dev" for v in split.values()), "test": sum(v == "test" for v in split.values())}

		# population per axis = the people the served file places on it (keyword gate already applied)
		pop: Dict[str, List[dict]] = {s: [p for p in served[slug][s]["1d"]["data"] if p["person_id"]] for s in subs}
		people = sorted({p["person_id"] for ps in pop.values() for p in ps})
		summaries = {pid: read_json(cfg.state_dir / "summaries" / str(pid) / topic.name_en / "summary.json") for pid in people}
		runs = {pid: run_points(s) if s else [] for pid, s in summaries.items()}
		kw = {s: list(sub.keywords) + list(extra.get(slug, {}).get(s, [])) for s, sub in subs.items()}

		# embed every point that some calibrated axis keeps (all points for B0 topics)
		want = set()
		for pid in people:
			for pts in runs[pid]:
				for p in pts:
					if slug in b0_topics or any(keyword_hits(p, kw[s]) or not kw[s] for s in subs):
						want.add(p)
		if want and not args.no_points:
			vec.ensure_points(topic, sorted(want))
		pv = vec.points(topic)

		for s, sub in subs.items():
			key = f"{slug}/{s}"
			rows = pop[s]
			pids = [p["person_id"] for p in rows]
			x_served = np.array([p["x"] for p in rows])
			party = {p["person_id"]: p["party"] for p in rows}
			E = np.vstack([vec.topic_vector(topic, pid) for pid in pids])
			r1, r2 = vec.refs_v1(sub), vec.refs_v2(sub)
			xs: Dict[str, Optional[np.ndarray]] = {"baseline": project(E, *r1)}
			drift = float(np.abs(xs["baseline"] - x_served).max())
			if r2 is not None:
				xs["A"] = project(E, *r2)
			have_points = all(text_hash(p) in pv for pid in pids for pts in runs[pid] for p in select_points(pts, kw[s]))
			if have_points:
				for name, weighted in (("B", False), ("B2", True)):
					PB = [points_vector(runs[pid], kw[s], pv, weighted=weighted) for pid in pids]
					# nobody should lose all points (the served gate already requires a keyword), fall back to topic vector
					PB = np.vstack([v if v is not None else E[i] for i, v in enumerate(PB)])
					xs[name] = project(PB, *r1)
					if name == "B" and r2 is not None:
						xs["AB"] = project(PB, *r2)
				n_fallback = sum(points_vector(runs[pid], kw[s], pv) is None for pid in pids)
			else:
				n_fallback = None
			if slug in b0_topics and all(text_hash(p) in pv for pid in pids for pts in runs[pid] for p in pts):
				P0 = np.vstack([points_vector(runs[pid], kw[s], pv, select=False) for pid in pids])
				xs["B0"] = project(P0, *r1)

			mid_served = subs_mid[s]["midpoint"]
			lab = {pid: labels.get(pid, {}).get(s) for pid in pids}
			axis_res = {"name_jp": sub.name_jp, "n_population": len(pids), "drift_vs_served": drift,
				"n_points_fallback": n_fallback, "variants": {}}
			for name, x in xs.items():
				xof = dict(zip(pids, x.tolist()))
				pts = {sp: [(xof[pid], lab[pid]) for pid in pids if lab[pid] in ("pro", "con", "neutral") and split.get(pid) == sp]
					for sp in ("dev", "test")}
				allpts = pts["dev"] + pts["test"]
				m_dev = fit_midpoint(pts["dev"])
				m_all = fit_midpoint(allpts)
				w_test = wrong_side(pts["test"], m_dev) if m_dev is not None else (None, None)
				w_all = wrong_side(allpts, m_all) if m_all is not None else (None, None)
				v = {
					"auc_dev": auc(pts["dev"]), "auc_test": auc(pts["test"]), "auc_all": auc(allpts),
					"n_dev": wrong_side(pts["dev"], 0)[1], "n_test": wrong_side(pts["test"], 0)[1],
					"midpoint_dev": m_dev, "wrong_test": w_test[0],
					"midpoint_all": m_all, "wrong_all_insample": w_all[0],
					"rho_vs_baseline": spearman(x, xs["baseline"]),
					"party_means": _party_means(x, pids, party),
				}
				if name == "baseline":
					v["wrong_all_served_midpoint"] = wrong_side(allpts, mid_served)[0]
					v["n_all"] = wrong_side(allpts, mid_served)[1]
				axis_res["variants"][name] = v
				for pid in pids:
					if pid in CANARIES:
						i = pids.index(pid)
						result["canaries"].append({"axis": key, "person_id": pid, "name": CANARIES[pid], "variant": name,
							"x": float(x[i]), "pct": float((x < x[i]).mean()), "label": lab[pid], "split": split.get(pid),
							"midpoint_dev": m_dev, "side": None if m_dev is None else ("pro" if x[i] >= m_dev else "con")})
			result["axes"][key] = axis_res
			log.info("%s: %s", key, "  ".join(f"{n} auc_test={(v['auc_test'] or 0):.3f}" for n, v in axis_res["variants"].items()))
	return result


def _party_means(x: np.ndarray, pids: List[int], party: Dict[int, str]) -> Dict[str, float]:
	acc = defaultdict(list)
	for xi, pid in zip(x, pids):
		acc[party[pid]].append(float(xi))
	return {p: round(float(np.mean(v)), 3) for p, v in acc.items() if len(v) >= 5}


# --- report ---

def fmt(v, nd=3):
	return "—" if v is None else f"{v:.{nd}f}"


def report(res: dict, variants: Sequence[str]) -> str:
	lines = ["| axis | n test | " + " | ".join(f"{v} AUC test" for v in variants) + " | "
		+ " | ".join(f"{v} wrong test" for v in variants) + " |",
		"|---|---|" + "---|" * (2 * len(variants))]
	tot = {v: [0, 0] for v in variants}
	tot_aucs = {v: [] for v in variants}
	for key, a in res["axes"].items():
		V = a["variants"]
		n_test = V["baseline"]["n_test"]
		aucs, wrongs = [], []
		for v in variants:
			r = V.get(v)
			if r is None:
				aucs.append("—"); wrongs.append("—"); continue
			aucs.append(fmt(r["auc_test"]))
			wrongs.append(f"{r['wrong_test']}/{n_test}" if r["wrong_test"] is not None else "—")
			if r["wrong_test"] is not None:
				tot[v][0] += r["wrong_test"]; tot[v][1] += n_test
			if r["auc_test"] is not None:
				tot_aucs[v].append(r["auc_test"])
		lines.append(f"| {key} | {n_test} | " + " | ".join(aucs) + " | " + " | ".join(wrongs) + " |")
	lines.append("| **total / mean** | | " + " | ".join(fmt(np.mean(tot_aucs[v]) if tot_aucs[v] else None) for v in variants)
		+ " | " + " | ".join(f"{t[0]}/{t[1]} ({100 * t[0] / max(t[1], 1):.1f}%)" for t in tot.values()) + " |")
	return "\n".join(lines)


def main(argv=None) -> int:
	ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
	ap.add_argument("--topics", help="comma-separated topic slugs (default: every topic with a calibrated axis)")
	ap.add_argument("--cache", default=os.environ.get("AXIS_EVAL_CACHE", str(REPO_ROOT / "s3_mirror" / ".topic-scaling" / "experiments")))
	ap.add_argument("--out", help="write the full result JSON here (default: <cache>/results.json)")
	ap.add_argument("--no-embed", action="store_true", help="never load the embedder; variants needing new vectors are skipped")
	ap.add_argument("--no-points", action="store_true", help="skip embedding points (B variants only where cached)")
	ap.add_argument("--b0-topics", default="defence", help="topics for the all-points control B0 (embeds every point)")
	ap.add_argument("--variants", default="baseline,A,B,B2,AB", help="columns in the printed table")
	args = ap.parse_args(argv)
	logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
	res = evaluate(args)
	out = Path(args.out or Path(args.cache) / "results.json")
	out.parent.mkdir(parents=True, exist_ok=True)
	out.write_text(json.dumps(res, ensure_ascii=False, indent=1), encoding="utf-8")
	base = [(a["variants"]["baseline"]["wrong_all_served_midpoint"], a["variants"]["baseline"]["n_all"]) for a in res["axes"].values()]
	print(f"baseline vs served midpoints (all labels): {sum(w for w, _ in base)}/{sum(n for _, n in base)} wrong side; "
		f"max |x - served x| = {max(a['drift_vs_served'] for a in res['axes'].values()):.2e}")
	print(report(res, args.variants.split(",")))
	print(f"wrote {out}")
	return 0


if __name__ == "__main__":
	sys.exit(main())
