from typing import Annotated, Any
import logging
from fastapi import APIRouter, Depends, HTTPException, Query

from core.storage import get_storage, Storage

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/speeches", tags=["speeches"])

# Ids are used to build storage keys, so only allow the characters the data actually uses
# (checked against s3_mirror 2026-12: person ids are digits, topics are ASCII slugs such as
# "Economy" / "all_speeches", issue ids look like "100103822X00119470726").
PERSON_ID_PATTERN = r"^\d+$"
SLUG_PATTERN = r"^[A-Za-z0-9_-]+$"

PersonId = Annotated[str, Query(pattern=PERSON_ID_PATTERN, max_length=20)]
Topic = Annotated[str, Query(pattern=SLUG_PATTERN, max_length=100)]
IssueId = Annotated[str, Query(pattern=SLUG_PATTERN, max_length=100)]
PageNumber = Annotated[int, Query(ge=0)]

NOT_FOUND = "Not found"

@router.get("/available", summary="Available speeches")
async def available_speeches(
	person_id: PersonId,
    storage: Storage = Depends(get_storage),
) -> Any:
	try:
		speech_files = storage.read_directory(f"kokkai-doc/repr_speeches_id_organized/{person_id}")
	except Exception:
		logger.warning("available_speeches: no directory for person %s", person_id, exc_info=True)
		raise HTTPException(status_code=404, detail=NOT_FOUND)
	return {
		"available_speeches": speech_files,
	}


@router.get("/get", summary="Get speech for a topic with page number")
async def get_speech(
	person_id: PersonId,
	topic: Topic,
	page_number: PageNumber,
	storage: Storage = Depends(get_storage)):

	jsonl_path = f"kokkai-doc/repr_speeches_id_organized/{person_id}/{topic}.jsonl"
	
	try:
		page = storage.read_jsonl_paginated(jsonl_path, page_number)
	except Exception:
		logger.warning("get_speech: could not read %s", jsonl_path, exc_info=True)
		raise HTTPException(status_code=404, detail=NOT_FOUND)
	return {
		"page_number": page.page_number,
		"number_of_lines": len(page.lines),
		"total_pages": page.total_pages,
		"total_lines": page.total_lines,
		"page": page.lines,
	}
	
@router.get("/get_first_page_of_all_topics", summary="Get first page of all topics for a person")
async def get_first_page_of_all_topics(
	person_id: PersonId,
	storage: Storage = Depends(get_storage)):

	topics_dir = f"kokkai-doc/repr_speeches_id_organized/{person_id}"
	try:
		topics = storage.read_directory(topics_dir)
	except Exception:
		logger.warning("get_first_page_of_all_topics: no directory %s", topics_dir, exc_info=True)
		raise HTTPException(status_code=404, detail=NOT_FOUND)
	first_pages_of_all_topics = []
	for topic in topics:
		try:
			page = storage.read_jsonl_paginated(f"kokkai-doc/repr_speeches_id_organized/{person_id}/{topic}", 0)
		except Exception:
			logger.warning("get_first_page_of_all_topics: could not read %s/%s", topics_dir, topic, exc_info=True)
			continue
		first_pages_of_all_topics.append({
			"topic": topic,
			"page": page.lines,
				"number_of_pages": page.total_pages,
			})
	
	return {
		"first_pages_of_all_topics": first_pages_of_all_topics,
	}

@router.get("/topics", summary="Topic names and search words used to file speeches (specs/topic-keyword-highlight §5)")
async def speech_topics(
	storage: Storage = Depends(get_storage)
	):
	try:
		return storage.read_json("kokkai-doc/topics/topics.json")
	except Exception:
		logger.warning("speech_topics: could not read topics.json", exc_info=True)
		raise HTTPException(status_code=404, detail="topics.json not found")


@router.get("/quality/aggregate", summary="Exchange-label counts for every labelled politician (specs/speech-quality-ui §2.1)")
async def quality_aggregate(
	storage: Storage = Depends(get_storage)
	):
	return storage.read_json("kokkai-doc/speech_quality/aggregate.json")


@router.get("/quality/site_stats", summary="Site-wide numbers for the dashboard loading cards (specs/dashboard-loading §8)")
async def quality_site_stats(
	storage: Storage = Depends(get_storage)
	):
	try:
		return storage.read_json("kokkai-doc/speech_quality/site_stats.json")
	except Exception:
		# optional file: the loading screen works without it
		logger.info("quality_site_stats: no site_stats.json")
		raise HTTPException(status_code=404, detail="site_stats.json not published yet")


@router.get("/quality/person", summary="One politician's labelled exchanges, newest first (specs/speech-quality-ui §2.2)")
async def quality_person(
	person_id: PersonId,
	storage: Storage = Depends(get_storage)
	):
	try:
		lines = storage.read_jsonl(f"kokkai-doc/speech_quality/persons/{person_id}.jsonl")
	except Exception:
		logger.info("quality_person: no exchange file for person %s", person_id)
		lines = []
	return {
		"exchanges": lines,
	}

@router.get("/get_issue_by_id", summary="Get issue by id")
async def get_issue_by_id(
	issue_id: IssueId,
	storage: Storage = Depends(get_storage)
):
	try:
		speeches = storage.read_jsonl(f"kokkai-doc/issues/{issue_id}/speeches.jsonl")
		meta = storage.read_json(f"kokkai-doc/issues/{issue_id}/meta.json")
	except Exception:
		logger.warning("get_issue_by_id: could not read issue %s", issue_id, exc_info=True)
		raise HTTPException(status_code=404, detail=NOT_FOUND)
	return {
		"speeches": speeches,
		"meta": meta,
	}
