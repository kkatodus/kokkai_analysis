"""Split stance summaries into numbered points and pick the ones that concern a sub-topic (variant B).

A summary looks like

	１．防衛費の増額自体には賛成
	・日本を取り巻く安全保障環境の厳しさ…
	２．防衛費のための増税には反対
	・…

A point is one numbered heading plus the ・bullets under it. Text before the first heading, if any, is its own point.
"""
from __future__ import annotations

import re
from typing import Iterable, List, Sequence

# a heading line: 1–2 digits (full or half width) then ． . or 、, e.g. 「１．」「2.」「10．」
HEADING_RE = re.compile(r"^\s*[0-9０-９]{1,2}\s*[．.、]")


def split_points(summary: str) -> List[str]:
	"""Numbered points of one summary run, each as heading + bullets (stripped, empty ones dropped)."""
	points: List[List[str]] = []
	current: List[str] = []
	for line in (summary or "").splitlines():
		if HEADING_RE.match(line) and current:
			points.append(current)
			current = []
		if line.strip():
			current.append(line.rstrip())
	if current:
		points.append(current)
	return ["\n".join(p).strip() for p in points if "\n".join(p).strip()]


def keyword_hits(text: str, keywords: Iterable[str]) -> int:
	"""How many of the keywords occur in the text (each counted once)."""
	return sum(1 for k in keywords if k and k in text)


def select_points(points: Sequence[str], keywords: Sequence[str]) -> List[str]:
	"""The points that mention at least one keyword. No keywords keeps every point (same as the axis gate)."""
	if not keywords:
		return list(points)
	return [p for p in points if keyword_hits(p, keywords) > 0]
