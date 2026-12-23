import json
from typing import Literal

from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from services.session import get_session, update_session
from services import ai_service

router = APIRouter()


class SessionRequest(BaseModel):
    session_id: str


class ChatTurn(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class ChatRequest(SessionRequest):
    message: str = Field(min_length=1)
    history: list[ChatTurn] | None = None


@router.post("/ai/interpret")
async def interpret(req: SessionRequest):
    session = get_session(req.session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    if not session.get("results"):
        raise HTTPException(status_code=400, detail="Run the analysis first")

    if session.get("ai_summary"):
        return {"summary": session["ai_summary"], "ai_available": True}

    if not ai_service.AI_AVAILABLE:
        return {"summary": None, "ai_available": False}

    results = session["results"]
    try:
        summary = await ai_service.generate_interpretation(session["method"], results)
    except ai_service.GeminiError as exc:
        return {"summary": None, "ai_available": True, "error": str(exc)}
    if session["results"] is results:
        update_session(req.session_id, ai_summary=summary)
    return {"summary": summary, "ai_available": True}


@router.post("/ai/conflicts")
async def detect_conflicts(req: SessionRequest):
    session = get_session(req.session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    conflicts = session.get("conflicts", [])
    if not conflicts or not ai_service.AI_AVAILABLE:
        return {"conflicts": conflicts, "ai_available": ai_service.AI_AVAILABLE}

    if session.get("ai_conflicts"):
        return {"conflicts": session["ai_conflicts"], "ai_available": True}

    try:
        enriched = await ai_service.analyze_conflicts_with_ai(conflicts, session["method"])
    except ai_service.GeminiError as exc:
        return {"conflicts": conflicts, "ai_available": True, "error": str(exc)}
    if session["conflicts"] is conflicts:
        update_session(req.session_id, ai_conflicts=enriched)
    return {"conflicts": enriched, "ai_available": True}


def _event(**fields):
    return f"data: {json.dumps(fields, ensure_ascii=False)}\n\n"


@router.post("/ai/chat")
async def chat(req: ChatRequest):
    session = get_session(req.session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    history = (
        session["chat_history"] if req.history is None
        else [turn.model_dump() for turn in req.history]
    )
    results = session.get("results")

    async def event_stream():
        parts = []
        try:
            async for text in ai_service.stream_chat(session, req.message, history):
                parts.append(text)
                yield _event(chunk=text)
        except ai_service.GeminiError as exc:
            yield _event(chunk=str(exc), error=True)
        else:
            if session.get("results") is results:
                new_history = history + [
                    {"role": "user", "content": req.message},
                    {"role": "assistant", "content": "".join(parts)},
                ]
                update_session(req.session_id, chat_history=new_history[-20:])
        yield _event(done=True)

    return StreamingResponse(event_stream(), media_type="text/event-stream")


@router.get("/sessions")
async def list_sessions():
    from services.session import get_all_completed_sessions
    sessions = get_all_completed_sessions()
    return {
        sid: {
            "method": s["method"],
            "alternatives": list(s["results"].keys()) if s.get("results") else [],
        }
        for sid, s in sessions.items()
    }


@router.get("/session/{session_id}")
async def get_session_data(session_id: str):
    session = get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    return {
        "method": session["method"],
        "results": session.get("results"),
        "conflicts": session.get("ai_conflicts") or session.get("conflicts", []),
        "ai_summary": session.get("ai_summary"),
    }
