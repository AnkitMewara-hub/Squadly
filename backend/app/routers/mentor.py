"""AI DSA Mentor endpoint (POST /api/mentor).

- Feature-flagged off by default (`MENTOR_ENABLED=false`).
- Requires authenticated user (`get_current_user`).
- Loads Problem server-side by `problemId` (numeric ID or slug).
- Never executes user code on the API; trusts only client-supplied testResults as data.
- Enforces daily per-user quota in DB (`mentor_interactions`).
- Calls Gemini REST API with `GEMINI_API_KEY` and `GEMINI_MODEL`, validates JSON output,
  and retries once on malformed output or transient failure.
- Sends zero PII (no names or emails) to the model.
"""

from __future__ import annotations

import json
import time
from datetime import datetime, timezone

import httpx
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import get_db
from app.models import MentorInteraction, Problem, User
from app.schemas import MentorRequest, MentorResponse
from app.security import get_current_user
from app.services.mentor_service import (
    build_mentor_messages,
    clamp_next_hint_level,
    parse_mentor_json,
)

router = APIRouter(prefix="/api", tags=["AI DSA Mentor"])

GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/models"
MAX_SERIALIZED_TESTS_CHARS = 12000


def _resolve_problem(db: Session, problem_id: int | str) -> Problem | None:
    if isinstance(problem_id, int):
        return db.query(Problem).filter(Problem.id == problem_id).first()
    raw = str(problem_id).strip()
    if raw.isdigit():
        found = db.query(Problem).filter(Problem.id == int(raw)).first()
        if found:
            return found
    return db.query(Problem).filter(Problem.slug == raw).first()


def _utc_day_start() -> datetime:
    now = datetime.now(timezone.utc)
    return now.replace(hour=0, minute=0, second=0, microsecond=0)


async def _call_gemini(
    *,
    api_key: str,
    model: str,
    system_instruction: str,
    user_payload: str,
    timeout_sec: float,
) -> tuple[str, int, int]:
    """Call Gemini REST generateContent and return (raw_text, input_tokens, output_tokens)."""
    url = f"{GEMINI_BASE_URL}/{model}:generateContent"
    body = {
        "system_instruction": {"parts": [{"text": system_instruction}]},
        "contents": [{"role": "user", "parts": [{"text": user_payload}]}],
        "generationConfig": {
            "temperature": 0.2,
            "responseMimeType": "application/json",
            "maxOutputTokens": 600,
        },
    }
    headers = {"Content-Type": "application/json", "x-goog-api-key": api_key}

    async with httpx.AsyncClient(timeout=timeout_sec) as client:
        resp = await client.post(url, json=body, headers=headers)

    if resp.status_code == 429:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="AI Mentor quota exceeded. Please try again shortly.",
        )
    if resp.status_code >= 400:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"AI Mentor API returned an error ({resp.status_code}). Please try again later.",
        )

    data = resp.json()
    candidates = data.get("candidates") or []
    parts = ((candidates[0].get("content") or {}).get("parts") or []) if candidates else []
    text = "".join(str(p.get("text") or "") for p in parts).strip()

    usage = data.get("usageMetadata") or {}
    in_tok = int(usage.get("promptTokenCount") or 0)
    out_tok = int(usage.get("candidatesTokenCount") or 0)
    return text, in_tok, out_tok


@router.post("/mentor", response_model=MentorResponse)
async def ask_mentor(
    payload: MentorRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    if not settings.mentor_enabled:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="AI DSA Mentor is currently disabled.",
        )

    api_key = (settings.gemini_api_key or "").strip()
    model = (settings.gemini_model or "").strip() or "gemini-2.5-flash"
    if not api_key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="AI Mentor is not configured yet (missing GEMINI_API_KEY).",
        )

    problem = _resolve_problem(db, payload.problemId)
    if not problem:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Problem not found.")

    serialized_tests = [tr.model_dump() for tr in payload.testResults]
    if len(json.dumps(serialized_tests, ensure_ascii=False)) > MAX_SERIALIZED_TESTS_CHARS:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Test results payload is too large.",
        )

    day_start = _utc_day_start()
    used_today = (
        db.query(func.count(MentorInteraction.id))
        .filter(
            MentorInteraction.user_id == current_user.id,
            MentorInteraction.created_at >= day_start,
        )
        .scalar()
        or 0
    )
    limit = max(1, int(settings.mentor_daily_limit))
    if used_today >= limit:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Daily mentor limit reached ({limit} requests per day). Try again tomorrow.",
        )

    next_hint_level = clamp_next_hint_level(payload.hintLevel)
    pattern_name = problem.pattern.name if problem.pattern else ""

    system_instruction, user_payload = build_mentor_messages(
        problem_title=problem.title,
        problem_statement=problem.statement,
        constraints=problem.constraints,
        pattern_name=pattern_name,
        optimal_complexity=problem.optimal_complexity,
        code=payload.code,
        test_results=serialized_tests,
        message=payload.message,
        next_hint_level=next_hint_level,
    )

    t0 = time.perf_counter()
    parsed: dict[str, str] | None = None
    total_in_tok = 0
    total_out_tok = 0
    last_err: Exception | None = None

    for attempt in range(2):
        try:
            prompt_text = (
                user_payload
                if attempt == 0
                else f"{user_payload}\n\nYour previous reply was invalid JSON. Return ONLY valid JSON with keys checked, failing_case, hint, next_step."
            )
            raw_text, in_tok, out_tok = await _call_gemini(
                api_key=api_key,
                model=model,
                system_instruction=system_instruction,
                user_payload=prompt_text,
                timeout_sec=settings.mentor_timeout_seconds,
            )
            total_in_tok += in_tok
            total_out_tok += out_tok
            parsed = parse_mentor_json(raw_text)
            break
        except httpx.TimeoutException as exc:
            last_err = exc
            if attempt == 1:
                raise HTTPException(
                    status_code=status.HTTP_504_GATEWAY_TIMEOUT,
                    detail="AI Mentor timed out. Please try again.",
                )
        except HTTPException:
            raise
        except (ValueError, json.JSONDecodeError) as exc:
            last_err = exc
            if attempt == 1:
                raise HTTPException(
                    status_code=status.HTTP_502_BAD_GATEWAY,
                    detail="AI Mentor returned an invalid response format. Please try again.",
                )
        except httpx.HTTPError as exc:
            last_err = exc
            if attempt == 1:
                raise HTTPException(
                    status_code=status.HTTP_502_BAD_GATEWAY,
                    detail="Could not reach the AI Mentor service. Please try again later.",
                )

    if parsed is None:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"AI Mentor failed: {last_err or 'unknown error'}.",
        )

    latency_ms = max(0, int((time.perf_counter() - t0) * 1000))
    interaction = MentorInteraction(
        user_id=current_user.id,
        problem_id=problem.id,
        hint_level=next_hint_level,
        latency_ms=latency_ms,
        input_tokens=total_in_tok,
        output_tokens=total_out_tok,
        still_confused=bool(payload.stillConfused),
        later_passed=False,
    )
    db.add(interaction)
    db.commit()
    db.refresh(interaction)

    return MentorResponse(
        checked=parsed["checked"],
        failing_case=parsed["failing_case"],
        hint=parsed["hint"],
        next_step=parsed["next_step"],
        hintLevel=next_hint_level,
        remainingToday=max(0, limit - (used_today + 1)),
        interactionId=interaction.id,
    )
