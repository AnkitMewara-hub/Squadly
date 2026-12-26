"""Free Fire-style automatic Duo (2) & Squad (4) matchmaking queue (/match/queue).

Single users click "Play Duo" or "Play Squad". We place them in `match_queue`,
rank waiting peers using our weighted cosine similarity feature vectors, and as
soon as enough players are searching (or the user clicks "Fill & Start Now"),
we automatically create a room with a host start_key, add everyone in, and push
a live `match_found` WebSocket event so all matched tabs enter the lobby together.
"""

from datetime import datetime, timezone

import numpy as np
from fastapi import APIRouter, Depends, HTTPException, status
from sklearn.metrics.pairwise import cosine_similarity
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import MatchQueueEntry, Problem, Room, RoomMember, RoomMessage, User
from app.routers.squad import PHASE_DURATIONS, _generate_room_code, _generate_start_key
from app.schemas import QueueJoinRequest, QueueMemberOut, QueueStatusOut
from app.security import get_current_user
from app.services.match_service import FEATURE_WEIGHTS, ensure_student_profile, user_to_vector
from app.services.ws_manager import notify_manager

router = APIRouter(prefix="/match/queue", tags=["Auto Matchmaking Queue"])

MODE_SIZES = {"duo": 2, "squad": 4}


def _rank_users_by_similarity(db: Session, anchor_user: User, candidates: list[User]) -> list[User]:
    """Order candidate users by weighted cosine similarity to `anchor_user`."""
    if not candidates:
        return []
    anchor_vec = user_to_vector(anchor_user, ensure_student_profile(db, anchor_user))
    weighted_anchor = (anchor_vec * FEATURE_WEIGHTS).reshape(1, -1)

    cand_vecs = np.vstack([
        user_to_vector(u, ensure_student_profile(db, u)) * FEATURE_WEIGHTS
        for u in candidates
    ])
    scores = cosine_similarity(weighted_anchor, cand_vecs)[0]
    paired = sorted(zip(candidates, scores), key=lambda pair: (-float(pair[1]), pair[0].id))
    return [u for u, _ in paired]


def _pick_problem(db: Session, problem_slug: str | None) -> Problem:
    if problem_slug:
        prob = db.query(Problem).filter(Problem.slug == problem_slug).first()
        if prob:
            return prob
    prob = db.query(Problem).order_by(Problem.level.asc(), Problem.id.asc()).first()
    if not prob:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No problems seeded yet.")
    return prob


def _create_auto_matched_room(
    db: Session,
    mode: str,
    target_size: int,
    problem: Problem,
    real_users: list[User],
    demo_users: list[User],
) -> Room:
    host = real_users[0]
    room = Room(
        room_code=_generate_room_code(db),
        start_key=_generate_start_key(),
        problem_id=problem.id,
        created_by=host.id,
        status="lobby",
        phase="solo_solve",
        phase_started_at=datetime.now(timezone.utc),
        phase_duration_seconds=PHASE_DURATIONS["solo_solve"],
        max_members=target_size,
    )
    db.add(room)
    db.flush()

    all_members = real_users + demo_users
    for u in all_members:
        db.add(
            RoomMember(
                room_id=room.id,
                user_id=u.id,
                status="solving",
                approach_submitted=bool(u.is_demo_peer),
                approach_note=(
                    f"Initial {u.preferred_language} strategy: spot the pattern invariant first "
                    "and test edge cases before coding."
                    if u.is_demo_peer
                    else ""
                ),
                stuck_point="Checking duplicate/boundary edge case." if u.is_demo_peer else "",
                time_complexity="O(n)" if u.is_demo_peer else "",
                space_complexity="O(1)" if u.is_demo_peer else "",
            )
        )

    label = "Duo (2)" if mode == "duo" else "Squad (4)"
    names = ", ".join(f"@{u.username}" for u in all_members)
    db.add(
        RoomMessage(
            room_id=room.id,
            user_id=None,
            message_type="system",
            content=(
                f"Auto-matched {label} lobby created for '{problem.title}'! "
                f"Teammates: {names}. Host @{host.username} can start with the room key when ready."
            ),
        )
    )
    return room


def _pool_counts(db: Session) -> tuple[int, int]:
    duo = db.query(MatchQueueEntry).filter(MatchQueueEntry.mode == "duo", MatchQueueEntry.status == "searching").count()
    squad = db.query(MatchQueueEntry).filter(MatchQueueEntry.mode == "squad", MatchQueueEntry.status == "searching").count()
    return duo, squad


def _serialize_waiting(db: Session, mode: str) -> list[QueueMemberOut]:
    rows = (
        db.query(MatchQueueEntry)
        .filter(MatchQueueEntry.mode == mode, MatchQueueEntry.status == "searching")
        .order_by(MatchQueueEntry.joined_at.asc())
        .all()
    )
    return [
        QueueMemberOut(
            user_id=r.user.id,
            username=r.user.username,
            name=r.user.name,
            preferred_language=r.user.preferred_language,
            skill_level=r.user.skill_level,
        )
        for r in rows
        if r.user is not None
    ]


async def _notify_queue_updates(db: Session, mode: str) -> None:
    duo_total, squad_total = _pool_counts(db)
    waiting = _serialize_waiting(db, mode)
    target_size = MODE_SIZES[mode]
    payload = {
        "event": "queue_update",
        "mode": mode,
        "target_size": target_size,
        "waiting_count": len(waiting),
        "waiting_users": [w.model_dump(mode="json") for w in waiting],
        "duo_searching_total": duo_total,
        "squad_searching_total": squad_total,
    }
    for member in waiting:
        await notify_manager.send_to_user(member.user_id, payload)


async def _notify_match_found(room: Room, mode: str, real_users: list[User], total_members: int) -> None:
    payload = {
        "event": "match_found",
        "mode": mode,
        "room_code": room.room_code,
        "problem_title": room.problem.title,
        "problem_slug": room.problem.slug,
        "member_count": total_members,
        "target_size": room.max_members,
        "host_username": real_users[0].username,
    }
    for u in real_users:
        await notify_manager.send_to_user(u.id, payload)


@router.get("/status", response_model=QueueStatusOut)
def get_queue_status(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    duo_total, squad_total = _pool_counts(db)
    entry = db.query(MatchQueueEntry).filter(MatchQueueEntry.user_id == current_user.id).first()
    if not entry:
        return QueueStatusOut(
            status="idle",
            duo_searching_total=duo_total,
            squad_searching_total=squad_total,
        )

    if entry.status == "matched" and entry.matched_room_code:
        return QueueStatusOut(
            status="matched",
            mode=entry.mode,
            target_size=entry.target_size,
            problem_slug=entry.problem_slug,
            matched_room_code=entry.matched_room_code,
            duo_searching_total=duo_total,
            squad_searching_total=squad_total,
            message=f"Matched into room {entry.matched_room_code}!",
        )

    waiting = _serialize_waiting(db, entry.mode)
    joined_at = entry.joined_at.replace(tzinfo=timezone.utc) if entry.joined_at.tzinfo is None else entry.joined_at
    return QueueStatusOut(
        status="searching",
        mode=entry.mode,
        target_size=entry.target_size,
        problem_slug=entry.problem_slug,
        waiting_count=len(waiting),
        waiting_users=waiting,
        duo_searching_total=duo_total,
        squad_searching_total=squad_total,
        joined_at=joined_at,
        message=f"Searching for {entry.mode.upper()} teammates ({len(waiting)}/{entry.target_size})...",
    )


@router.post("/join", response_model=QueueStatusOut)
async def join_auto_match_queue(
    payload: QueueJoinRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Enter the Duo (2) or Squad (4) auto-match queue and pair immediately when ready."""
    mode = payload.mode
    target_size = MODE_SIZES[mode]
    problem = _pick_problem(db, payload.problem_slug)

    entry = db.query(MatchQueueEntry).filter(MatchQueueEntry.user_id == current_user.id).first()
    if entry:
        entry.mode = mode
        entry.target_size = target_size
        entry.problem_slug = problem.slug
        entry.status = "searching"
        entry.matched_room_code = None
        entry.joined_at = datetime.now(timezone.utc)
    else:
        entry = MatchQueueEntry(
            user_id=current_user.id,
            mode=mode,
            target_size=target_size,
            problem_slug=problem.slug,
            status="searching",
        )
        db.add(entry)
    db.commit()
    db.refresh(entry)

    # Look for other searching real users in the same mode
    other_entries = (
        db.query(MatchQueueEntry)
        .filter(
            MatchQueueEntry.mode == mode,
            MatchQueueEntry.status == "searching",
            MatchQueueEntry.user_id != current_user.id,
        )
        .all()
    )

    if len(other_entries) >= target_size - 1:
        other_users = [e.user for e in other_entries if e.user is not None]
        ranked_others = _rank_users_by_similarity(db, current_user, other_users)
        chosen_others = ranked_others[: target_size - 1]
        chosen_ids = {u.id for u in chosen_others} | {current_user.id}

        real_group = [current_user] + chosen_others
        room = _create_auto_matched_room(db, mode, target_size, problem, real_group, [])

        for row in db.query(MatchQueueEntry).filter(MatchQueueEntry.user_id.in_(chosen_ids)).all():
            row.status = "matched"
            row.matched_room_code = room.room_code

        db.commit()
        db.refresh(room)

        await _notify_match_found(room, mode, real_group, len(real_group))
        await _notify_queue_updates(db, mode)

        duo_total, squad_total = _pool_counts(db)
        return QueueStatusOut(
            status="matched",
            mode=mode,
            target_size=target_size,
            problem_slug=problem.slug,
            matched_room_code=room.room_code,
            waiting_count=target_size,
            duo_searching_total=duo_total,
            squad_searching_total=squad_total,
            message=f"Match found! Entering {mode.upper()} room {room.room_code}.",
        )

    await _notify_queue_updates(db, mode)
    waiting = _serialize_waiting(db, mode)
    duo_total, squad_total = _pool_counts(db)
    return QueueStatusOut(
        status="searching",
        mode=mode,
        target_size=target_size,
        problem_slug=problem.slug,
        waiting_count=len(waiting),
        waiting_users=waiting,
        duo_searching_total=duo_total,
        squad_searching_total=squad_total,
        joined_at=entry.joined_at.replace(tzinfo=timezone.utc) if entry.joined_at.tzinfo is None else entry.joined_at,
        message=f"Searching for {mode.upper()} teammates ({len(waiting)}/{target_size})...",
    )


@router.post("/fill-now", response_model=QueueStatusOut)
async def fill_and_start_now(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Pair everyone currently searching in the user's mode + top ML demo peers so they can start instantly."""
    entry = db.query(MatchQueueEntry).filter(MatchQueueEntry.user_id == current_user.id).first()
    if not entry or entry.status != "searching":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Join the Duo or Squad queue first.",
        )

    mode = entry.mode
    target_size = entry.target_size
    problem = _pick_problem(db, entry.problem_slug)

    other_entries = (
        db.query(MatchQueueEntry)
        .filter(
            MatchQueueEntry.mode == mode,
            MatchQueueEntry.status == "searching",
            MatchQueueEntry.user_id != current_user.id,
        )
        .all()
    )
    ranked_reals = _rank_users_by_similarity(db, current_user, [e.user for e in other_entries if e.user])
    chosen_reals = ranked_reals[: target_size - 1]
    real_group = [current_user] + chosen_reals
    real_ids = {u.id for u in real_group}

    needed_demo = max(0, target_size - len(real_group))
    demo_candidates = (
        db.query(User)
        .filter(User.is_demo_peer.is_(True), ~User.id.in_(real_ids))
        .all()
    )
    ranked_demos = _rank_users_by_similarity(db, current_user, demo_candidates)[:needed_demo]

    room = _create_auto_matched_room(db, mode, target_size, problem, real_group, ranked_demos)

    for row in db.query(MatchQueueEntry).filter(MatchQueueEntry.user_id.in_(real_ids)).all():
        row.status = "matched"
        row.matched_room_code = room.room_code

    db.commit()
    db.refresh(room)

    await _notify_match_found(room, mode, real_group, len(real_group) + len(ranked_demos))
    await _notify_queue_updates(db, mode)

    duo_total, squad_total = _pool_counts(db)
    return QueueStatusOut(
        status="matched",
        mode=mode,
        target_size=target_size,
        problem_slug=problem.slug,
        matched_room_code=room.room_code,
        waiting_count=target_size,
        duo_searching_total=duo_total,
        squad_searching_total=squad_total,
        message=f"Squad filled with top ML peers! Entering room {room.room_code}.",
    )


@router.post("/leave", response_model=QueueStatusOut)
async def leave_auto_match_queue(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    entry = db.query(MatchQueueEntry).filter(MatchQueueEntry.user_id == current_user.id).first()
    mode = entry.mode if entry else None
    if entry:
        db.delete(entry)
        db.commit()
    if mode:
        await _notify_queue_updates(db, mode)

    duo_total, squad_total = _pool_counts(db)
    return QueueStatusOut(
        status="idle",
        duo_searching_total=duo_total,
        squad_searching_total=squad_total,
        message="Left matchmaking queue.",
    )
