"""Timed Squad Contest Mode routes (/contest) and real-time leaderboard WebSocket (/ws/contest)."""

import secrets
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, WebSocket, WebSocketDisconnect, status
from sqlalchemy.orm import Session

from app.database import SessionLocal, get_db
from app.models import (
    Contest,
    ContestParticipant,
    ContestSubmission,
    Problem,
    User,
)
from app.schemas import (
    ContestCreateRequest,
    ContestDetailOut,
    ContestLeaderboardEntryOut,
    ContestProblemOut,
    ContestReviewOut,
    ContestReviewProblemOut,
    ContestReviewSubmissionOut,
    ContestSubmitRequest,
    ContestSubmitResultOut,
    ContestSummaryOut,
)
from app.security import get_current_user, get_user_from_token_str
from app.services.judge_service import execute_code
from app.services.ws_manager import contest_ws_manager

router = APIRouter(tags=["Timed Squad Contest"])


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _to_utc(dt: datetime | None) -> datetime | None:
    if dt is None:
        return None
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt


def _generate_contest_code(db: Session) -> str:
    alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    for _ in range(25):
        code = "C" + "".join(secrets.choice(alphabet) for _ in range(5))
        if not db.query(Contest).filter(Contest.room_code == code).first():
            return code
    return "C" + secrets.token_hex(2).upper()


def _normalize_verdict(raw_verdict: str) -> str:
    v = (raw_verdict or "").lower()
    if v == "accepted":
        return "AC"
    if "time limit" in v:
        return "TLE"
    if "wrong" in v:
        return "WA"
    return "RE"


def _remaining_seconds(contest: Contest) -> int:
    """Server-authoritative remaining countdown seconds."""
    if contest.status == "waiting":
        return int(contest.duration_minutes * 60)
    if contest.status == "ended" or contest.ends_at is None:
        return 0
    delta = (_to_utc(contest.ends_at) - _utcnow()).total_seconds()
    return max(0, int(delta))


def _sync_contest_expiry(db: Session, contest: Contest) -> bool:
    """Transition a live contest to `ended` once server clock reaches `ends_at`."""
    if contest.status == "live" and contest.ends_at is not None:
        if _utcnow() >= _to_utc(contest.ends_at):
            contest.status = "ended"
            db.commit()
            db.refresh(contest)
            return True
    return False


def _get_contest_or_404(db: Session, room_code: str) -> Contest:
    contest = db.query(Contest).filter(Contest.room_code == room_code.upper()).first()
    if not contest:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Contest not found.")
    return contest


def _load_contest_problems(db: Session, problem_ids: list[int]) -> list[Problem]:
    if not problem_ids:
        return []
    rows = db.query(Problem).filter(Problem.id.in_(problem_ids)).all()
    by_id = {p.id: p for p in rows}
    return [by_id[pid] for pid in problem_ids if pid in by_id]


def _recompute_participant_stats(db: Session, contest: Contest, participant: ContestParticipant) -> None:
    """Recalculate score (best partial credit up to 100/problem), solved count, and ICPC penalty."""
    subs = (
        db.query(ContestSubmission)
        .filter(ContestSubmission.contest_id == contest.id, ContestSubmission.user_id == participant.user_id)
        .order_by(ContestSubmission.submitted_at.asc())
        .all()
    )
    started = _to_utc(contest.started_at) or _utcnow()

    best_score: dict[int, int] = {}
    solved_set: set[int] = set()
    wrong_before_ac: dict[int, int] = {}
    total_penalty = 0

    for sub in subs:
        pid = sub.problem_id
        if sub.verdict == "AC":
            best_score[pid] = 100
            if pid not in solved_set:
                solved_set.add(pid)
                elapsed_min = max(0, int(((_to_utc(sub.submitted_at) - started).total_seconds()) // 60))
                total_penalty += elapsed_min + wrong_before_ac.get(pid, 0) * 5
        else:
            if pid not in solved_set:
                wrong_before_ac[pid] = wrong_before_ac.get(pid, 0) + 1
            partial = int(round((sub.passed_tests / sub.total_tests) * 100)) if sub.total_tests > 0 else 0
            best_score[pid] = max(best_score.get(pid, 0), min(99, partial))

    participant.score = sum(best_score.values())
    participant.solved_count = len(solved_set)
    participant.total_penalty_minutes = total_penalty


def _build_leaderboard(db: Session, contest: Contest, viewer_id: int) -> list[ContestLeaderboardEntryOut]:
    subs_by_user: dict[int, dict[str, str]] = {}
    for sub in contest.submissions:
        u_map = subs_by_user.setdefault(sub.user_id, {})
        key = str(sub.problem_id)
        # Keep AC once achieved
        if u_map.get(key) != "AC":
            u_map[key] = sub.verdict

    ordered = sorted(
        contest.participants,
        key=lambda p: (-p.score, -p.solved_count, p.total_penalty_minutes, _to_utc(p.joined_at)),
    )
    entries: list[ContestLeaderboardEntryOut] = []
    for idx, part in enumerate(ordered, start=1):
        u = part.user
        entries.append(
            ContestLeaderboardEntryOut(
                rank=idx,
                user_id=u.id,
                username=u.username,
                name=u.name,
                preferred_language=u.preferred_language,
                avatar_url=u.avatar_url,
                score=part.score,
                solved_count=part.solved_count,
                total_penalty_minutes=part.total_penalty_minutes,
                problem_statuses=subs_by_user.get(u.id, {}),
                is_me=u.id == viewer_id,
            )
        )
    return entries


def _serialize_contest(db: Session, contest: Contest, viewer_id: int) -> ContestDetailOut:
    problems = _load_contest_problems(db, list(contest.problem_ids or []))
    problems_out = [
        ContestProblemOut(
            id=p.id,
            slug=p.slug,
            title=p.title,
            level=p.level,
            difficulty=p.difficulty,
            pattern_name=p.pattern.name,
            statement=p.statement,
            constraints=p.constraints,
            sample_cases=p.sample_cases,
            starter_code=p.starter_code,
            function_name=p.function_name,
            hidden_test_count=len(p.test_cases or []),
        )
        for p in problems
    ]
    return ContestDetailOut(
        id=contest.id,
        room_code=contest.room_code,
        title=contest.title,
        host_user_id=contest.host_user_id,
        is_host=contest.host_user_id == viewer_id,
        is_participant=any(p.user_id == viewer_id for p in contest.participants),
        duration_minutes=contest.duration_minutes,
        status=contest.status,
        started_at=_to_utc(contest.started_at),
        ends_at=_to_utc(contest.ends_at),
        remaining_seconds=_remaining_seconds(contest),
        problems=problems_out,
        leaderboard=_build_leaderboard(db, contest, viewer_id),
        created_at=_to_utc(contest.created_at),
    )


@router.get("/contest/list", response_model=list[ContestSummaryOut])
def list_contests(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List recent waiting, live, and ended contests."""
    contests = db.query(Contest).order_by(Contest.created_at.desc()).limit(25).all()
    output: list[ContestSummaryOut] = []
    for c in contests:
        _sync_contest_expiry(db, c)
        output.append(
            ContestSummaryOut(
                id=c.id,
                room_code=c.room_code,
                title=c.title,
                duration_minutes=c.duration_minutes,
                problem_count=len(c.problem_ids or []),
                participant_count=len(c.participants),
                status=c.status,
                remaining_seconds=_remaining_seconds(c),
                is_participant=any(p.user_id == current_user.id for p in c.participants),
                is_host=c.host_user_id == current_user.id,
                created_at=_to_utc(c.created_at),
            )
        )
    return output


@router.post("/contest/create", response_model=ContestDetailOut, status_code=status.HTTP_201_CREATED)
def create_contest(
    payload: ContestCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Host creates a timed contest room with fixed duration and selected problems."""
    unique_ids = list(dict.fromkeys(payload.problem_ids))
    problems = _load_contest_problems(db, unique_ids)
    if len(problems) != len(unique_ids):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="One or more selected problem IDs do not exist.",
        )

    contest = Contest(
        room_code=_generate_contest_code(db),
        title=payload.title.strip(),
        host_user_id=current_user.id,
        duration_minutes=payload.duration_minutes,
        problem_ids=unique_ids,
        status="waiting",
    )
    db.add(contest)
    db.flush()

    db.add(ContestParticipant(contest_id=contest.id, user_id=current_user.id))
    db.commit()
    db.refresh(contest)
    return _serialize_contest(db, contest, current_user.id)


@router.post("/contest/join/{room_code}", response_model=ContestDetailOut)
async def join_contest(
    room_code: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Join an existing waiting or live contest."""
    contest = _get_contest_or_404(db, room_code)
    _sync_contest_expiry(db, contest)

    if contest.status == "ended":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="This contest has already ended.")

    existing = any(p.user_id == current_user.id for p in contest.participants)
    if not existing:
        db.add(ContestParticipant(contest_id=contest.id, user_id=current_user.id))
        db.commit()
        db.refresh(contest)
        await contest_ws_manager.broadcast(
            contest.room_code,
            {
                "event": "leaderboard_updated",
                "leaderboard": [e.model_dump(mode="json") for e in _build_leaderboard(db, contest, current_user.id)],
                "remaining_seconds": _remaining_seconds(contest),
            },
        )
    return _serialize_contest(db, contest, current_user.id)


@router.post("/contest/{room_code}/start", response_model=ContestDetailOut)
async def start_contest(
    room_code: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Host starts the synchronized server-authoritative contest clock."""
    contest = _get_contest_or_404(db, room_code)
    if contest.host_user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only the contest host can start the timer.")
    if contest.status == "live":
        return _serialize_contest(db, contest, current_user.id)
    if contest.status == "ended":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Contest has already ended.")

    now = _utcnow()
    contest.status = "live"
    contest.started_at = now
    contest.ends_at = now + timedelta(minutes=contest.duration_minutes)
    db.commit()
    db.refresh(contest)

    await contest_ws_manager.broadcast(
        contest.room_code,
        {
            "event": "contest_started",
            "room_code": contest.room_code,
            "started_at": now.isoformat(),
            "ends_at": contest.ends_at.isoformat(),
            "remaining_seconds": _remaining_seconds(contest),
        },
    )
    return _serialize_contest(db, contest, current_user.id)


@router.post("/contest/{room_code}/end", response_model=ContestDetailOut)
async def end_contest(
    room_code: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Host ends the contest early to unlock post-contest peer review."""
    contest = _get_contest_or_404(db, room_code)
    if contest.host_user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only the host can end this contest.")

    contest.status = "ended"
    contest.ends_at = _utcnow()
    db.commit()
    db.refresh(contest)

    await contest_ws_manager.broadcast(
        contest.room_code,
        {"event": "contest_ended", "room_code": contest.room_code},
    )
    return _serialize_contest(db, contest, current_user.id)


@router.get("/contest/{room_code}", response_model=ContestDetailOut)
def get_contest(
    room_code: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Return contest metadata, problem list, server-synced remaining seconds, and leaderboard."""
    contest = _get_contest_or_404(db, room_code)
    _sync_contest_expiry(db, contest)
    return _serialize_contest(db, contest, current_user.id)


@router.post("/contest/{room_code}/submit", response_model=ContestSubmitResultOut)
async def submit_contest_solution(
    room_code: str,
    payload: ContestSubmitRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Evaluate a contest submission via Judge service, update score & penalty, broadcast leaderboard."""
    contest = _get_contest_or_404(db, room_code)
    _sync_contest_expiry(db, contest)

    if contest.status != "live":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot submit while contest status is '{contest.status}'.",
        )
    if payload.problem_id not in (contest.problem_ids or []):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Problem is not part of this contest.")

    participant = (
        db.query(ContestParticipant)
        .filter(ContestParticipant.contest_id == contest.id, ContestParticipant.user_id == current_user.id)
        .first()
    )
    if not participant:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Join the contest before submitting.")

    problem = db.query(Problem).filter(Problem.id == payload.problem_id).first()
    if not problem:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Problem not found.")

    judge_res = await execute_code(
        code=payload.code,
        language=payload.language,
        problem=problem,
        use_hidden_tests=True,
    )
    short_verdict = _normalize_verdict(judge_res["verdict"])

    submission = ContestSubmission(
        contest_id=contest.id,
        user_id=current_user.id,
        problem_id=problem.id,
        language=payload.language,
        code=payload.code,
        verdict=short_verdict,
        approach_note=payload.approach_note.strip(),
        passed_tests=judge_res["passed_count"],
        total_tests=judge_res["total_count"],
        runtime_ms=judge_res["runtime_ms"],
    )
    db.add(submission)
    db.flush()

    _recompute_participant_stats(db, contest, participant)
    db.commit()
    db.refresh(contest)
    db.refresh(participant)

    leaderboard = _build_leaderboard(db, contest, current_user.id)
    remaining = _remaining_seconds(contest)

    await contest_ws_manager.broadcast(
        contest.room_code,
        {
            "event": "leaderboard_updated",
            "room_code": contest.room_code,
            "leaderboard": [e.model_dump(mode="json") for e in leaderboard],
            "remaining_seconds": remaining,
        },
    )

    return ContestSubmitResultOut(
        verdict=short_verdict,
        raw_verdict=judge_res["verdict"],
        passed_tests=judge_res["passed_count"],
        total_tests=judge_res["total_count"],
        runtime_ms=judge_res["runtime_ms"],
        message=judge_res.get("message", ""),
        results=judge_res.get("results", []),
        score=participant.score,
        solved_count=participant.solved_count,
        total_penalty_minutes=participant.total_penalty_minutes,
        remaining_seconds=remaining,
        leaderboard=leaderboard,
    )


@router.get("/contest/{room_code}/review", response_model=ContestReviewOut)
def get_contest_review(
    room_code: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Post-contest peer code & approach comparison (strictly locked until contest ends)."""
    contest = _get_contest_or_404(db, room_code)
    _sync_contest_expiry(db, contest)

    if contest.status != "ended":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Peer review unlocks only after the contest ends.",
        )

    problems = _load_contest_problems(db, list(contest.problem_ids or []))
    review_problems: list[ContestReviewProblemOut] = []

    for prob in problems:
        # Keep each participant's latest submission (or latest AC) for clean review
        latest_by_user: dict[int, ContestSubmission] = {}
        for sub in contest.submissions:
            if sub.problem_id != prob.id:
                continue
            prev = latest_by_user.get(sub.user_id)
            if prev is None or sub.verdict == "AC" or (prev.verdict != "AC" and sub.submitted_at >= prev.submitted_at):
                latest_by_user[sub.user_id] = sub

        subs_out = [
            ContestReviewSubmissionOut(
                user_id=sub.user.id,
                username=sub.user.username,
                name=sub.user.name,
                avatar_url=sub.user.avatar_url,
                language=sub.language,
                verdict=sub.verdict,
                passed_tests=sub.passed_tests,
                total_tests=sub.total_tests,
                runtime_ms=sub.runtime_ms,
                code=sub.code,
                approach_note=sub.approach_note,
                submitted_at=_to_utc(sub.submitted_at),
            )
            for sub in latest_by_user.values()
        ]
        review_problems.append(
            ContestReviewProblemOut(
                id=prob.id,
                title=prob.title,
                slug=prob.slug,
                difficulty=prob.difficulty,
                pattern_name=prob.pattern.name,
                optimal_complexity=prob.optimal_complexity,
                submissions=subs_out,
            )
        )

    return ContestReviewOut(
        room_code=contest.room_code,
        title=contest.title,
        status=contest.status,
        leaderboard=_build_leaderboard(db, contest, current_user.id),
        problems=review_problems,
    )


@router.websocket("/ws/contest/{room_code}")
async def contest_websocket(
    websocket: WebSocket,
    room_code: str,
    token: str = Query(default=""),
):
    """Real-time WebSocket for contest start/end events, presence, and live leaderboard updates."""
    code = room_code.upper()
    with SessionLocal() as db:
        user = get_user_from_token_str(token, db)
        contest = db.query(Contest).filter(Contest.room_code == code).first()
        if not user or not contest:
            await websocket.close(code=1008)
            return
        user_id = user.id

    await contest_ws_manager.connect(code, user_id, websocket)
    await contest_ws_manager.broadcast(
        code,
        {"event": "presence", "online_user_ids": contest_ws_manager.online_user_ids(code)},
    )
    try:
        while True:
            data = await websocket.receive_json()
            if data.get("type") == "ping":
                await websocket.send_json({"event": "pong"})
    except WebSocketDisconnect:
        contest_ws_manager.disconnect(code, user_id, websocket)
        await contest_ws_manager.broadcast(
            code,
            {"event": "presence", "online_user_ids": contest_ws_manager.online_user_ids(code)},
        )
