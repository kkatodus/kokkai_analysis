"""Tests for the scaling-axis-accuracy experiment helpers (run from data/: ../.venv-topic-scaling/bin/python -m pytest topic_scaling/tests -q)."""
from __future__ import annotations

import numpy as np

from topic_scaling.experiments.axis_eval import auc, fit_midpoint, points_vector, project, split_of, text_hash, wrong_side
from topic_scaling.experiments.points import keyword_hits, select_points, split_points

SUMMARY = """１．防衛費の増額自体には賛成
・安全保障環境の厳しさに言及。

２．防衛費のための増税には反対
・決算剰余金を充てれば増税は不要と主張。
10．食料安全保障を重視
・農業予算の確保を求める。"""


def test_split_points_heading_plus_bullets():
	pts = split_points(SUMMARY)
	assert len(pts) == 3
	assert pts[0] == "１．防衛費の増額自体には賛成\n・安全保障環境の厳しさに言及。"
	assert pts[1].startswith("２．防衛費のための増税には反対\n・決算剰余金")
	assert pts[2].startswith("10．食料安全保障")


def test_split_points_preamble_and_halfwidth():
	pts = split_points("前置きの一文。\n1. 見出し\n・点\n2.次\n・点2")
	assert pts == ["前置きの一文。", "1. 見出し\n・点", "2.次\n・点2"]
	assert split_points("") == []


def test_bullet_with_number_is_not_a_heading():
	# a number inside a bullet (e.g. 「・2%」) must not start a new point
	pts = split_points("１．見出し\n・GDP比2%に増額\n・43兆円")
	assert len(pts) == 1


def test_select_points_by_keywords():
	pts = split_points(SUMMARY)
	assert select_points(pts, ["増税"]) == [pts[1]]
	assert select_points(pts, ["予算"]) == [pts[2]]
	assert select_points(pts, []) == pts
	assert keyword_hits(pts[1], ["増税", "防衛費", "国債"]) == 2


def test_points_vector_drops_empty_runs_and_weights():
	runs = [["a 予算", "b"], ["c"]]
	pv = {text_hash("a 予算"): np.array([1.0, 0.0]), text_hash("b"): np.array([0.0, 1.0]), text_hash("c"): np.array([5.0, 5.0])}
	v = points_vector(runs, ["予算"], pv)
	assert np.allclose(v, [1.0, 0.0])          # run 2 keeps nothing and is dropped
	assert points_vector([["b"]], ["予算"], pv) is None
	v_all = points_vector(runs, ["予算"], pv, select=False)
	assert np.allclose(v_all, [(0.5 + 5) / 2, (0.5 + 5) / 2])


def test_project_matches_reference_points():
	pro, con = np.array([1.0, 0.0]), np.array([0.0, 0.0])
	x = project(np.vstack([pro, con, (pro + con) / 2]), pro, con)
	assert np.allclose(x, [1.0, -1.0, 0.0])


def test_metrics_and_split():
	pts = [(-1.0, "con"), (-0.5, "con"), (0.2, "neutral"), (0.5, "pro"), (1.0, "pro")]
	assert auc(pts) == 1.0
	m = fit_midpoint(pts)
	assert -0.5 < m < 0.5
	assert wrong_side(pts, m) == (0, 4)
	assert wrong_side([(0.1, "con"), (-0.1, "pro")], 0.0) == (2, 2)
	s = split_of("defence", list(range(100)))
	assert sum(v == "dev" for v in s.values()) == 60
	assert s == split_of("defence", list(reversed(range(100))))   # order-independent
