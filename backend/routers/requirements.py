"""Intake is stateless. The browser retains edits and decisions until export."""

import json
from pathlib import Path

from fastapi import APIRouter, HTTPException

from services import ai_service, intake, similarity

router = APIRouter(prefix="/requirements")
CASES = Path(__file__).resolve().parents[2] / "examples" / "ai-intake" / "cases.json"


@router.get("/example")
def example():
    sources, drafts = [], []
    for group in json.loads(CASES.read_text(encoding="utf-8"))[:2]:
        for sid, role, text, title, description, *kind in group["messages"]:
            source = intake.Source(source_id=sid, stakeholder_role=role, text=text)
            sources.append(source)
            item = intake.Suggestion(
                source_id=sid, title=title, description=description,
                type=kind[0] if kind else "functional", evidence_quote=text, needs_review=False,
            )
            drafts.append(intake.ground(item, {sid: source}))
    return {"sources": sources, "requirements": drafts, "synthetic": True,
            "ai_available": ai_service.AI_AVAILABLE, "model": ai_service._MODEL}


@router.post("/extract")
async def extract(request: intake.ExtractionRequest):
    if not ai_service.AI_AVAILABLE:
        raise HTTPException(503, "Configure GEMINI_API_KEY and restart, or try the synthetic example.")
    try:
        drafts = await intake.extract(request.sources)
    except ai_service.GeminiError as exc:
        raise HTTPException(502, str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(502, "Gemini returned invalid fields or unverified evidence. "
                                 "No drafts were imported. Try fewer messages.") from exc
    return {"requirements": drafts, "model": ai_service._MODEL}


@router.post("/similarity")
def search(request: intake.SimilarityRequest):
    try:
        vectors = similarity.encode([item.description for item in request.items])
    except Exception as exc:
        raise HTTPException(503, "Local encoder unavailable. Install requirements-intake.txt "
                                 "and run python scripts/download_encoder.py.") from exc
    ids = [item.id for item in request.items]
    return {"model": similarity.MODEL, "revision": similarity.REVISION,
            "neighbors": similarity.neighbors(ids, vectors, request.threshold, request.k)}


@router.post("/export")
def export(request: intake.ExportRequest):
    return intake.export_csv(request)


@router.post("/compare")
async def compare(request: intake.PairRequest):
    if not ai_service.AI_AVAILABLE:
        raise HTTPException(503, "Configure GEMINI_API_KEY and restart to compare drafts.")
    try:
        return await intake.compare(request)
    except ai_service.GeminiError as exc:
        raise HTTPException(502, str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(502, "Unverified comparison. Review the two descriptions manually.") from exc
