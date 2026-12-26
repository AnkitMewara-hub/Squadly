"""4-Person Co-Op Study Rooms, Invite Popups, Host Join Approvals, and WebSockets."""

import secrets
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, WebSocket, WebSocketDisconnect, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.database import SessionLocal, get_db
from app.models import (
    Problem,
    Room,
    RoomInvite,
    RoomJoinRequest,
    RoomMember,
    RoomMessage,
    User,
)
from app.schemas import (
    ApproachSubmitRequest,
    InviteByUsernameRequest,
    InvitePeerRequest,
    PendingNotificationsOut,
    RoomCreateRequest,
    RoomDetailOut,
    RoomInviteOut,
    RoomJoinRequestOut,
    RoomMemberOut,
    RoomMessageCreate,
    RoomMessageOut,
    RoomPhaseUpdate,
    RoomStartRequest,
    RoomStatusUpdate,
    RoomSummaryOut,
    UserSearchResultOut,
)
from app.security import get_current_user, get_user_from_token_str
from app.services.ws_manager import notify_manager, ws_manager

router = APIRouter(tags=["Squad Rooms"])

PHASE_DURATIONS = {
    "solo_solve": 30 * 60,   # 30 minutes
    "peer_review": 15 * 60,  # 15 minutes
}


def _to_utc(dt: datetime) -> datetime:
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt


def _generate_room_code(db: Session) -> str:
    alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    for _ in range(20):
        code = "".join(secrets.choice(alphabet) for _ in range(6))
        if not db.query(Room).filter(Room.room_code == code).first():
            return code
    return secrets.token_hex(3).upper()


def _serialize_invite(invite: RoomInvite) -> RoomInviteOut:
    room = invite.room
    return RoomInviteOut(
        id=invite.id,
        room_id=room.id,
        room_code=room.room_code,
        problem_title=room.problem.title,
        difficulty=room.problem.difficulty,
        pattern_name=room.problem.pattern.name,
        member_count=len(room.members),
        max_members=room.max_members,
        inviter_username=invite.inviter.username,
        inviter_name=invite.inviter.name,
        status=invite.status,
        created_at=_to_utc(invite.created_at),
    )


def _serialize_join_request(req: RoomJoinRequest) -> RoomJoinRequestOut:
    room = req.room
    return RoomJoinRequestOut(
        id=req.id,
        room_id=room.id,
        room_code=room.room_code,
        problem_title=room.problem.title,
        requester_id=req.requester.id,
        requester_username=req.requester.username,
        requester_name=req.requester.name,
        requester_language=req.requester.preferred_language,
        requester_skill_level=req.requester.skill_level,
        status=req.status,
        created_at=_to_utc(req.created_at),
    )


def _generate_start_key() -> str:
    alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    return "".join(secrets.choice(alphabet) for _ in range(6))


def _serialize_room(db: Session, room: Room, viewer_id: int) -> RoomDetailOut:
    viewer_member = next((m for m in room.members if m.user_id == viewer_id), None)
    viewer_unlocked = bool(viewer_member and viewer_member.approach_submitted)
    is_host = bool(room.created_by == viewer_id or (room.created_by is None and room.members and room.members[0].user_id == viewer_id))

    members_out: list[RoomMemberOut] = []
    for member in room.members:
        is_me = member.user_id == viewer_id
        # Server-enforced Blind Approach Lock
        locked = bool(member.approach_submitted and not is_me and not viewer_unlocked)
        show_text = bool(member.approach_submitted and (is_me or viewer_unlocked))
        members_out.append(
            RoomMemberOut(
                id=member.id,
                user_id=member.user_id,
                username=member.user.username,
                name=member.user.name,
                preferred_language=member.user.preferred_language,
                status=member.status,
                approach_submitted=member.approach_submitted,
                approach_locked=locked,
                approach_note=member.approach_note if show_text else None,
                stuck_point=member.stuck_point if show_text else None,
                time_complexity=member.time_complexity if show_text else None,
                space_complexity=member.space_complexity if show_text else None,
                joined_at=_to_utc(member.joined_at),
                is_me=is_me,
            )
        )

    messages_out = [
        RoomMessageOut(
            id=msg.id,
            user_id=msg.user_id,
            username=msg.user.username if msg.user else "QuadCode",
            message_type=msg.message_type,
            content=msg.content,
            created_at=_to_utc(msg.created_at),
        )
        for msg in room.messages[-100:]
    ]

    pending_requests_count = 0
    if is_host:
        pending_requests_count = (
            db.query(RoomJoinRequest)
            .filter(RoomJoinRequest.room_id == room.id, RoomJoinRequest.status == "pending")
            .count()
        )

    return RoomDetailOut(
        id=room.id,
        room_code=room.room_code,
        # Only reveal the host start key to the room host
        start_key=(room.start_key or None) if is_host else None,
        problem_id=room.problem_id,
        problem_slug=room.problem.slug,
        problem_title=room.problem.title,
        difficulty=room.problem.difficulty,
        pattern_name=room.problem.pattern.name,
        optimal_complexity=room.problem.optimal_complexity,
        created_by=room.created_by,
        is_host=is_host,
        status=room.status,
        phase=room.phase,
        phase_started_at=_to_utc(room.phase_started_at),
        phase_duration_seconds=room.phase_duration_seconds,
        max_members=room.max_members,
        my_approach_submitted=viewer_unlocked,
        members=members_out,
        messages=messages_out,
        pending_requests_count=pending_requests_count,
        created_at=_to_utc(room.created_at),
    )


def _get_room_or_404(db: Session, room_code: str) -> Room:
    room = db.query(Room).filter(Room.room_code == room_code.upper()).first()
    if not room:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Squad room not found.")
    return room


def _add_member_to_room(db: Session, room: Room, user: User, system_note: str) -> None:
    if any(m.user_id == user.id for m in room.members):
        return
    if len(room.members) >= room.max_members:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Squad room is already full (4/4 peers).",
        )
    member = RoomMember(
        room_id=room.id,
        user_id=user.id,
        status="solving",
        approach_submitted=bool(user.is_demo_peer),
        approach_note=(
            f"Initial {user.preferred_language} strategy: check sorted/monotonic invariant first, "
            "avoid O(n^2) nested loops, and verify empty/duplicate edge cases before coding."
            if user.is_demo_peer
            else ""
        ),
        stuck_point="Double-checking pointer boundary condition on duplicates." if user.is_demo_peer else "",
        time_complexity="O(n)" if user.is_demo_peer else "",
        space_complexity="O(1)" if user.is_demo_peer else "",
    )
    db.add(member)
    db.add(
        RoomMessage(
            room_id=room.id,
            user_id=None,
            message_type="system",
            content=system_note,
        )
    )


def _room_host_id(room: Room) -> int | None:
    if room.created_by is not None:
        return room.created_by
    if room.members:
        return room.members[0].user_id
    return None


@router.get("/squad/users/search", response_model=list[UserSearchResultOut])
def search_users_to_invite(
    q: str = Query(default="", max_length=60),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Search registered peers by username or name for live room invites."""
    term = f"%{q.strip().lower()}%"
    query = db.query(User).filter(User.id != current_user.id)
    if q.strip():
        query = query.filter(or_(User.username.ilike(term), User.name.ilike(term)))
    users = query.order_by(User.is_demo_peer.asc(), User.is_online.desc(), User.username.asc()).limit(12).all()
    return [
        UserSearchResultOut(
            id=u.id,
            username=u.username,
            name=u.name,
            preferred_language=u.preferred_language,
            skill_level=u.skill_level,
            is_online=bool(u.is_online or notify_manager.is_connected(u.id)),
            is_demo_peer=bool(u.is_demo_peer),
        )
        for u in users
    ]


@router.get("/squad/notifications/pending", response_model=PendingNotificationsOut)
def get_pending_notifications(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Return pending incoming invites, host join-approval requests, and my outgoing requests."""
    invites = (
        db.query(RoomInvite)
        .filter(RoomInvite.invitee_id == current_user.id, RoomInvite.status == "pending")
        .order_by(RoomInvite.created_at.desc())
        .all()
    )

    hosted_room_ids = [
        r.id for r in db.query(Room).filter(Room.created_by == current_user.id).all()
    ]
    join_requests = (
        db.query(RoomJoinRequest)
        .filter(RoomJoinRequest.room_id.in_(hosted_room_ids), RoomJoinRequest.status == "pending")
        .order_by(RoomJoinRequest.created_at.desc())
        .all()
        if hosted_room_ids
        else []
    )

    outgoing = (
        db.query(RoomJoinRequest)
        .filter(RoomJoinRequest.requester_id == current_user.id, RoomJoinRequest.status == "pending")
        .order_by(RoomJoinRequest.created_at.desc())
        .all()
    )

    return PendingNotificationsOut(
        invites=[_serialize_invite(i) for i in invites],
        join_requests=[_serialize_join_request(r) for r in join_requests],
        my_outgoing_requests=[_serialize_join_request(r) for r in outgoing],
    )


@router.get("/squad/rooms", response_model=list[RoomSummaryOut])
def list_rooms(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rooms = db.query(Room).order_by(Room.created_at.desc()).limit(25).all()
    return [
        RoomSummaryOut(
            id=r.id,
            room_code=r.room_code,
            problem_slug=r.problem.slug,
            problem_title=r.problem.title,
            difficulty=r.problem.difficulty,
            pattern_name=r.problem.pattern.name,
            status=r.status,
            phase=r.phase,
            member_count=len(r.members),
            max_members=r.max_members,
            is_member=any(m.user_id == current_user.id for m in r.members),
            created_at=_to_utc(r.created_at),
        )
        for r in rooms
    ]


@router.post("/squad/rooms", response_model=RoomDetailOut, status_code=status.HTTP_201_CREATED)
def create_room(
    payload: RoomCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    problem = db.query(Problem).filter(Problem.slug == payload.problem_slug).first()
    if not problem:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Problem not found.")

    room = Room(
        room_code=_generate_room_code(db),
        start_key=_generate_start_key(),
        problem_id=problem.id,
        created_by=current_user.id,
        status="lobby",
        phase="solo_solve",
        phase_started_at=datetime.now(timezone.utc),
        phase_duration_seconds=PHASE_DURATIONS["solo_solve"],
        max_members=4,
    )
    db.add(room)
    db.flush()

    db.add(RoomMember(room_id=room.id, user_id=current_user.id, status="solving"))
    db.add(
        RoomMessage(
            room_id=room.id,
            user_id=None,
            message_type="system",
            content=(
                f"Lobby {room.room_code} created by @{current_user.username} for '{problem.title}'. "
                "Gather your squad, test mic/video, and start the session with the host key!"
            ),
        )
    )
    db.commit()
    db.refresh(room)
    return _serialize_room(db, room, current_user.id)


@router.post("/squad/rooms/{room_code}/start", response_model=RoomDetailOut)
async def start_room_session(
    room_code: str,
    payload: RoomStartRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Validate host start key, flip room to `active`, and redirect everyone into the code console."""
    room = _get_room_or_404(db, room_code)
    if _room_host_id(room) != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the room host can start the session with the start key.",
        )

    expected_key = (room.start_key or "").strip().upper()
    provided_key = payload.start_key.strip().replace("-", "").upper()
    if expected_key and provided_key != expected_key.replace("-", "").upper():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid start key. Check the key shown on your host panel.",
        )

    room.status = "active"
    room.phase = "solo_solve"
    room.phase_started_at = datetime.now(timezone.utc)
    room.phase_duration_seconds = PHASE_DURATIONS["solo_solve"]
    db.add(
        RoomMessage(
            room_id=room.id,
            user_id=None,
            message_type="system",
            content=f"@{current_user.username} started the session! Redirecting all peers to the Code Console...",
        )
    )
    db.commit()
    db.refresh(room)

    await ws_manager.broadcast(
        room.room_code,
        {
            "event": "room_started",
            "room_code": room.room_code,
            "problem_slug": room.problem.slug,
            "phase_started_at": _to_utc(room.phase_started_at).isoformat(),
            "phase_duration_seconds": room.phase_duration_seconds,
        },
    )
    return _serialize_room(db, room, current_user.id)


@router.get("/squad/rooms/{room_code}", response_model=RoomDetailOut)
def get_room(
    room_code: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    room = _get_room_or_404(db, room_code)
    return _serialize_room(db, room, current_user.id)


@router.post("/squad/rooms/{room_code}/request-join", response_model=RoomJoinRequestOut, status_code=status.HTTP_201_CREATED)
async def request_to_join_room(
    room_code: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Submit a join request — the room host receives a real-time approval popup first."""
    room = _get_room_or_404(db, room_code)

    if any(m.user_id == current_user.id for m in room.members):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You are already a member of this squad room.",
        )

    if len(room.members) >= room.max_members:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Squad room is already full (4/4 peers).",
        )

    existing = (
        db.query(RoomJoinRequest)
        .filter(
            RoomJoinRequest.room_id == room.id,
            RoomJoinRequest.requester_id == current_user.id,
            RoomJoinRequest.status == "pending",
        )
        .first()
    )
    if existing:
        req_out = _serialize_join_request(existing)
    else:
        req = RoomJoinRequest(room_id=room.id, requester_id=current_user.id, status="pending")
        db.add(req)
        db.commit()
        db.refresh(req)
        req_out = _serialize_join_request(req)

    host_id = _room_host_id(room)
    if host_id is not None:
        await notify_manager.send_to_user(
            host_id,
            {"event": "join_request", "request": req_out.model_dump(mode="json")},
        )
    await ws_manager.broadcast(
        room.room_code,
        {"event": "join_request_received", "request": req_out.model_dump(mode="json")},
    )
    return req_out


@router.post("/squad/rooms/{room_code}/join")
async def join_room(
    room_code: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Smart join endpoint: existing members enter directly; outsiders create a host-approval request."""
    room = _get_room_or_404(db, room_code)
    if any(m.user_id == current_user.id for m in room.members):
        return {"joined": True, "approval_required": False, "room": _serialize_room(db, room, current_user.id)}

    if len(room.members) >= room.max_members:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Squad room is already full (4/4 peers).",
        )

    # Check if user was already invited to this room — accept that invite automatically
    pending_invite = (
        db.query(RoomInvite)
        .filter(
            RoomInvite.room_id == room.id,
            RoomInvite.invitee_id == current_user.id,
            RoomInvite.status == "pending",
        )
        .first()
    )
    if pending_invite:
        pending_invite.status = "accepted"
        _add_member_to_room(
            db,
            room,
            current_user,
            f"@{current_user.username} accepted the invite and joined ({len(room.members) + 1}/{room.max_members}).",
        )
        db.commit()
        db.refresh(room)
        await ws_manager.broadcast(
            room.room_code,
            {"event": "room_updated", "summary": f"@{current_user.username} joined"},
        )
        return {"joined": True, "approval_required": False, "room": _serialize_room(db, room, current_user.id)}

    # Otherwise enforce host approval popup flow
    req_out = await request_to_join_room(room_code, current_user, db)
    return {
        "joined": False,
        "approval_required": True,
        "message": f"Join request sent to room {room.room_code} host. Waiting for approval...",
        "request": req_out,
    }


async def _send_invite_or_add_demo(db: Session, room: Room, inviter: User, target: User) -> dict:
    if any(m.user_id == target.id for m in room.members):
        return {"mode": "already_member", "message": f"@{target.username} is already in the room.", "room": _serialize_room(db, room, inviter.id)}

    if len(room.members) >= room.max_members:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Squad room is already full (4/4 peers).",
        )

    # Seeded demo peers join instantly so solo testers can explore Blind Approach Lock
    if target.is_demo_peer:
        _add_member_to_room(
            db,
            room,
            target,
            f"@{inviter.username} matched demo peer {target.name} (@{target.username}, {target.preferred_language}) into the squad.",
        )
        db.commit()
        db.refresh(room)
        await ws_manager.broadcast(
            room.room_code,
            {"event": "room_updated", "summary": f"{target.username} joined via matchmaking"},
        )
        return {"mode": "demo_joined", "message": f"{target.name} joined the squad.", "room": _serialize_room(db, room, inviter.id)}

    # Real registered users ALWAYS get an interactive invite popup!
    existing = (
        db.query(RoomInvite)
        .filter(
            RoomInvite.room_id == room.id,
            RoomInvite.invitee_id == target.id,
            RoomInvite.status == "pending",
        )
        .first()
    )
    if not existing:
        invite = RoomInvite(room_id=room.id, inviter_id=inviter.id, invitee_id=target.id, status="pending")
        db.add(invite)
        db.commit()
        db.refresh(invite)
    else:
        invite = existing

    inv_out = _serialize_invite(invite)
    await notify_manager.send_to_user(
        target.id,
        {"event": "room_invite", "invite": inv_out.model_dump(mode="json")},
    )
    return {
        "mode": "invite_sent",
        "message": f"Live invite popup sent to @{target.username}!",
        "invite": inv_out,
        "room": _serialize_room(db, room, inviter.id),
    }


@router.post("/squad/rooms/{room_code}/invite")
async def invite_peer(
    room_code: str,
    payload: InvitePeerRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    room = _get_room_or_404(db, room_code)
    peer = db.query(User).filter(User.id == payload.user_id).first()
    if not peer:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Peer not found.")
    return await _send_invite_or_add_demo(db, room, current_user, peer)


@router.post("/squad/rooms/{room_code}/invite-by-username")
async def invite_peer_by_username(
    room_code: str,
    payload: InviteByUsernameRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    room = _get_room_or_404(db, room_code)
    username = payload.username.strip().lstrip("@").lower()
    peer = db.query(User).filter(User.username == username).first()
    if not peer:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"User '@{username}' not found.")
    if peer.id == current_user.id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="You cannot invite yourself.")
    return await _send_invite_or_add_demo(db, room, current_user, peer)


@router.post("/squad/invites/{invite_id}/accept")
async def accept_invite(
    invite_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    invite = db.query(RoomInvite).filter(RoomInvite.id == invite_id).first()
    if not invite or invite.invitee_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invite not found.")
    if invite.status != "pending":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invite is no longer pending.")

    room = invite.room
    invite.status = "accepted"
    _add_member_to_room(
        db,
        room,
        current_user,
        f"@{current_user.username} accepted @{invite.inviter.username}'s invite and joined ({len(room.members) + 1}/{room.max_members}).",
    )
    db.commit()
    db.refresh(room)

    await ws_manager.broadcast(
        room.room_code,
        {"event": "room_updated", "summary": f"@{current_user.username} accepted the invite"},
    )
    await notify_manager.send_to_user(
        invite.inviter_id,
        {
            "event": "invite_accepted",
            "room_code": room.room_code,
            "username": current_user.username,
            "name": current_user.name,
        },
    )
    return {"room_code": room.room_code, "room": _serialize_room(db, room, current_user.id)}


@router.post("/squad/invites/{invite_id}/decline")
async def decline_invite(
    invite_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    invite = db.query(RoomInvite).filter(RoomInvite.id == invite_id).first()
    if not invite or invite.invitee_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invite not found.")
    invite.status = "declined"
    db.commit()

    await notify_manager.send_to_user(
        invite.inviter_id,
        {
            "event": "invite_declined",
            "room_code": invite.room.room_code,
            "username": current_user.username,
        },
    )
    return {"message": "Invite declined."}


@router.post("/squad/join-requests/{request_id}/approve")
async def approve_join_request(
    request_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    req = db.query(RoomJoinRequest).filter(RoomJoinRequest.id == request_id).first()
    if not req:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Join request not found.")
    room = req.room
    if _room_host_id(room) != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only the room host can approve join requests.")
    if req.status != "pending":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Join request is no longer pending.")

    requester = req.requester
    _add_member_to_room(
        db,
        room,
        requester,
        f"@{current_user.username} approved @{requester.username} to join ({len(room.members) + 1}/{room.max_members}).",
    )
    req.status = "approved"
    db.commit()
    db.refresh(room)

    await ws_manager.broadcast(
        room.room_code,
        {"event": "room_updated", "summary": f"@{requester.username} approved and joined"},
    )
    await notify_manager.send_to_user(
        requester.id,
        {
            "event": "join_request_approved",
            "room_code": room.room_code,
            "problem_title": room.problem.title,
            "host_username": current_user.username,
        },
    )
    return {"message": f"Approved @{requester.username}!", "room": _serialize_room(db, room, current_user.id)}


@router.post("/squad/join-requests/{request_id}/decline")
async def decline_join_request(
    request_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    req = db.query(RoomJoinRequest).filter(RoomJoinRequest.id == request_id).first()
    if not req:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Join request not found.")
    room = req.room
    if _room_host_id(room) != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only the room host can decline join requests.")
    req.status = "declined"
    db.commit()

    await notify_manager.send_to_user(
        req.requester_id,
        {
            "event": "join_request_declined",
            "room_code": room.room_code,
            "host_username": current_user.username,
        },
    )
    await ws_manager.broadcast(room.room_code, {"event": "room_updated", "summary": "request_declined"})
    return {"message": "Join request declined."}


@router.patch("/squad/rooms/{room_code}/status", response_model=RoomDetailOut)
async def update_member_status(
    room_code: str,
    payload: RoomStatusUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    room = _get_room_or_404(db, room_code)
    member = next((m for m in room.members if m.user_id == current_user.id), None)
    if not member:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Join the room first.")

    member.status = payload.status
    db.commit()
    db.refresh(room)

    await ws_manager.broadcast(
        room.room_code,
        {"event": "status_updated", "user_id": current_user.id, "username": current_user.username, "status": payload.status},
    )
    return _serialize_room(db, room, current_user.id)


@router.patch("/squad/rooms/{room_code}/phase", response_model=RoomDetailOut)
async def update_room_phase(
    room_code: str,
    payload: RoomPhaseUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    room = _get_room_or_404(db, room_code)
    if not any(m.user_id == current_user.id for m in room.members):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Join the room first.")

    room.phase = payload.phase
    room.phase_started_at = datetime.now(timezone.utc)
    room.phase_duration_seconds = PHASE_DURATIONS[payload.phase]
    room.status = "review" if payload.phase == "peer_review" else "active"

    label = "15-min Peer Review & Walkthrough" if payload.phase == "peer_review" else "30-min Solo Solve"
    db.add(
        RoomMessage(
            room_id=room.id,
            user_id=None,
            message_type="system",
            content=f"@{current_user.username} switched room phase to: {label}.",
        )
    )
    db.commit()
    db.refresh(room)

    await ws_manager.broadcast(
        room.room_code,
        {
            "event": "phase_updated",
            "phase": room.phase,
            "phase_started_at": _to_utc(room.phase_started_at).isoformat(),
            "phase_duration_seconds": room.phase_duration_seconds,
        },
    )
    return _serialize_room(db, room, current_user.id)


@router.post("/squad/rooms/{room_code}/approach", response_model=RoomDetailOut)
async def submit_blind_approach(
    room_code: str,
    payload: ApproachSubmitRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    room = _get_room_or_404(db, room_code)
    member = next((m for m in room.members if m.user_id == current_user.id), None)
    if not member:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Join the room first.")

    member.approach_submitted = True
    member.approach_note = payload.approach_note.strip()
    member.stuck_point = payload.stuck_point.strip()
    member.time_complexity = payload.time_complexity.strip()
    member.space_complexity = payload.space_complexity.strip()
    if member.status == "solving":
        member.status = "ready"

    db.add(
        RoomMessage(
            room_id=room.id,
            user_id=None,
            message_type="system",
            content=f"@{current_user.username} locked in their blind approach.",
        )
    )
    db.commit()
    db.refresh(room)

    await ws_manager.broadcast(
        room.room_code,
        {"event": "approach_locked", "user_id": current_user.id, "username": current_user.username},
    )
    return _serialize_room(db, room, current_user.id)


@router.post("/squad/rooms/{room_code}/messages", response_model=RoomMessageOut, status_code=status.HTTP_201_CREATED)
async def post_room_message(
    room_code: str,
    payload: RoomMessageCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    room = _get_room_or_404(db, room_code)
    if not any(m.user_id == current_user.id for m in room.members):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Join the room first.")

    msg = RoomMessage(
        room_id=room.id,
        user_id=current_user.id,
        message_type=payload.message_type,
        content=payload.content.strip(),
    )
    db.add(msg)
    db.commit()
    db.refresh(msg)

    out = RoomMessageOut(
        id=msg.id,
        user_id=msg.user_id,
        username=current_user.username,
        message_type=msg.message_type,
        content=msg.content,
        created_at=_to_utc(msg.created_at),
    )
    await ws_manager.broadcast(
        room.room_code,
        {"event": "chat_message", "message": out.model_dump(mode="json")},
    )
    return out


@router.websocket("/ws/notifications")
async def notifications_websocket(
    websocket: WebSocket,
    token: str = Query(default=""),
):
    """Global per-user WebSocket delivering invite and host join-approval popups in real time."""
    with SessionLocal() as db:
        user = get_user_from_token_str(token, db)
        if not user:
            await websocket.close(code=1008)
            return
        user_id = user.id

    await notify_manager.connect(user_id, websocket)
    try:
        while True:
            data = await websocket.receive_json()
            if data.get("type") == "ping":
                await websocket.send_json({"event": "pong"})
    except WebSocketDisconnect:
        notify_manager.disconnect(user_id, websocket)


@router.websocket("/ws/squad/{room_code}")
async def squad_websocket(
    websocket: WebSocket,
    room_code: str,
    token: str = Query(default=""),
):
    """Real-time room WebSocket for live presence, chat, challenges, and status sync."""
    normalized_code = room_code.upper()
    with SessionLocal() as db:
        user = get_user_from_token_str(token, db)
        room = db.query(Room).filter(Room.room_code == normalized_code).first()
        if not user or not room:
            await websocket.close(code=1008)
            return
        user_id = user.id
        username = user.username

    await ws_manager.connect(normalized_code, user_id, websocket)
    await ws_manager.broadcast(
        normalized_code,
        {
            "event": "presence",
            "online_user_ids": ws_manager.online_user_ids(normalized_code),
            "username": username,
            "action": "connected",
        },
    )

    try:
        while True:
            data = await websocket.receive_json()
            event_type = data.get("type")

            if event_type == "chat":
                content = str(data.get("content", "")).strip()[:1500]
                msg_type = "challenge" if data.get("message_type") == "challenge" else "chat"
                if not content:
                    continue
                with SessionLocal() as db:
                    room = db.query(Room).filter(Room.room_code == normalized_code).first()
                    if not room:
                        continue
                    msg = RoomMessage(
                        room_id=room.id,
                        user_id=user_id,
                        message_type=msg_type,
                        content=content,
                    )
                    db.add(msg)
                    db.commit()
                    db.refresh(msg)
                    payload_out = {
                        "id": msg.id,
                        "user_id": user_id,
                        "username": username,
                        "message_type": msg_type,
                        "content": content,
                        "created_at": _to_utc(msg.created_at).isoformat(),
                    }
                await ws_manager.broadcast(
                    normalized_code,
                    {"event": "chat_message", "message": payload_out},
                )

            elif event_type == "status":
                new_status = str(data.get("status", "solving"))
                if new_status not in {"solving", "stuck", "ready", "done"}:
                    continue
                with SessionLocal() as db:
                    room = db.query(Room).filter(Room.room_code == normalized_code).first()
                    if room:
                        member = (
                            db.query(RoomMember)
                            .filter(RoomMember.room_id == room.id, RoomMember.user_id == user_id)
                            .first()
                        )
                        if member:
                            member.status = new_status
                            db.commit()
                await ws_manager.broadcast(
                    normalized_code,
                    {"event": "status_updated", "user_id": user_id, "username": username, "status": new_status},
                )

            elif event_type in {"webrtc_offer", "webrtc_answer", "webrtc_ice"}:
                target_id = data.get("to_user_id")
                if target_id is None:
                    continue
                try:
                    target_int = int(target_id)
                except (TypeError, ValueError):
                    continue
                await ws_manager.send_to_user_in_room(
                    normalized_code,
                    target_int,
                    {
                        "event": event_type,
                        "from_user_id": user_id,
                        "from_username": username,
                        "payload": data.get("payload"),
                    },
                )

            elif event_type == "media_state":
                await ws_manager.broadcast(
                    normalized_code,
                    {
                        "event": "media_state",
                        "user_id": user_id,
                        "mic_on": bool(data.get("mic_on")),
                        "video_on": bool(data.get("video_on")),
                    },
                    exclude_user_id=user_id,
                )

            elif event_type == "speaking":
                await ws_manager.broadcast(
                    normalized_code,
                    {
                        "event": "speaking",
                        "user_id": user_id,
                        "is_speaking": bool(data.get("is_speaking")),
                    },
                    exclude_user_id=user_id,
                )

            elif event_type == "ping":
                await websocket.send_json({"event": "pong"})
    except WebSocketDisconnect:
        ws_manager.disconnect(normalized_code, user_id, websocket)
        await ws_manager.broadcast(
            normalized_code,
            {
                "event": "presence",
                "online_user_ids": ws_manager.online_user_ids(normalized_code),
                "username": username,
                "action": "disconnected",
            },
        )
