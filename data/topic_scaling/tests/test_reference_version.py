"""TOPIC_SCALING_REFERENCE_VERSION (specs/scaling-axis-accuracy §6): v2 references behind a flag, v2 midpoints."""
from __future__ import annotations

import json
from pathlib import Path

import pytest

from topic_scaling import config as tsconfig
from topic_scaling.experiments.merge_v2_fit import merge, v2_block
from topic_scaling.project import axis_block
from topic_scaling.tests.test_topic_scaling import make_topic

EX = {"pro": {"opinions": ["賛成"]}, "con": {"opinions": ["反対"]}}
EX2 = {"version": "v2", "pro": {"opinions": ["賛成2"]}, "con": {"opinions": ["反対2"]}}


def write_axes(root: Path, t, entries, v2_for=()):
	d = root / t.name_jp
	(d / "examples").mkdir(parents=True)
	(d / f"{t.name_jp}_axis.json").write_text(json.dumps(entries, ensure_ascii=False), encoding="utf-8")
	for e in entries:
		(d / "examples" / f"{e['topic']}_example_speeches.json").write_text(json.dumps(EX), encoding="utf-8")
		if e["slug"] in v2_for:
			(d / "examples" / f"{e['topic']}_example_speeches.v2.json").write_text(json.dumps(EX2), encoding="utf-8")


def test_load_axes_reference_version(tmp_path: Path):
	t = make_topic()
	write_axes(tmp_path, t, [
		{"topic": "再稼働", "slug": "restart", "pro": "p", "con": "c"},
		{"topic": "輸出", "slug": "export", "pro": "p", "con": "c", "reference_version": "v1"},  # pinned
		{"topic": "新設", "slug": "newbuild", "pro": "p", "con": "c"},                           # no v2 file
	], v2_for=("restart", "export"))
	v1 = {s.slug: s for s in tsconfig.load_axes(tmp_path, t)}
	assert all(s.reference_version == "v1" for s in v1.values())
	assert v1["restart"].examples()["pro"] == ["賛成"]
	v2 = {s.slug: s for s in tsconfig.load_axes(tmp_path, t, "v2")}
	assert v2["restart"].reference_version == "v2" and v2["restart"].examples()["pro"] == ["賛成2"]
	assert v2["export"].reference_version == "v1" and v2["newbuild"].reference_version == "v1"
	with pytest.raises(tsconfig.AxisError, match="unknown reference version"):
		tsconfig.load_axes(tmp_path, t, "v3")


def test_config_flag_default_v1(monkeypatch):
	monkeypatch.delenv("TOPIC_SCALING_REFERENCE_VERSION", raising=False)
	assert tsconfig.load_config().reference_version == "v1"
	monkeypatch.setenv("TOPIC_SCALING_REFERENCE_VERSION", "v2")
	assert tsconfig.load_config().reference_version == "v2"


def test_axis_block_picks_midpoint_by_version(tmp_path: Path):
	t = make_topic()
	mk = lambda v: tsconfig.SubTopic(topic=t, slug="restart", name_jp="再稼働", pro="p", con="c",
		examples_path=tmp_path / "x.json", reference_version=v)
	v2mid = {"midpoint": 0.3, "neutral_from": 0.2, "neutral_to": 0.4, "confidence": "high"}
	entry = {"status": "calibrated", "midpoint": -1.0, "neutral_from": -1.1, "neutral_to": -0.9, "confidence": "medium"}
	assert axis_block(mk("v1"), {**entry, "v2": v2mid}) == {"pro": "p", "con": "c", "midpoint": -1.0,
		"neutral_from": -1.1, "neutral_to": -0.9, "confidence": "medium"}   # v1 output unchanged by a v2 block
	assert axis_block(mk("v2"), {**entry, "v2": v2mid}) == {"pro": "p", "con": "c", "reference_version": "v2", **v2mid}
	assert axis_block(mk("v2"), entry) == {"pro": "p", "con": "c", "reference_version": "v2"}  # no v1 midpoint on v2 x
	assert axis_block(mk("v2"), {"status": "unclear", "v2": v2mid}) == {"pro": "p", "con": "c", "reference_version": "v2"}


def test_merge_v2_fit():
	fit = {"midpoint": 0.3, "neutral_from": 0.2, "neutral_to": 0.4, "midpoint_ci90": [0.1, 0.5], "auc": 0.9123,
		"agreement": 0.85, "counts": {"pro": 5}, "pct_below_neutral": 0.3, "pct_above_neutral": 0.6}
	b = v2_block(fit)
	assert b["confidence"] == "high" and b["auc"] == 0.912 and b["pct_neutral"] == 0.1
	assert v2_block({**fit, "agreement": 0.7})["confidence"] == "medium"
	assert v2_block({**fit, "auc": 0.7}) is None
	mids = {"topics": {"nuclear": {"restart": {"status": "calibrated", "midpoint": 1.0}, "export": {"status": "calibrated", "v2": {}}}}}
	out, dropped = merge(mids, {"nuclear/restart": fit, "nuclear/export": {**fit, "auc": 0.6}}, ["nuclear/restart", "nuclear/export"])
	assert out["topics"]["nuclear"]["restart"]["midpoint"] == 1.0 and out["topics"]["nuclear"]["restart"]["v2"]["midpoint"] == 0.3
	assert "v2" not in out["topics"]["nuclear"]["export"] and dropped == ["nuclear/export"]
	assert "v2" not in mids["topics"]["nuclear"]["restart"]   # input not mutated
