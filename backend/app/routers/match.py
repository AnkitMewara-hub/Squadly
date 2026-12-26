"""Smart 4th-player matchmaking routes (/match)."""

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Room, User
from app.schemas import MatchRecommendResponse
from app.security import get_current_user
from app.services.match_service import (
    FEATURE_LABELS,
    FEATURE_WEIGHTS,
    ensure_student_profile,
    get_room_squad_users,
    recommend_fourth_player,
    user_to_vector,
)

router = APIRouter(prefix="/match", tags=["Matchmaking"])


@router.get("/profile")
def my_match_profile(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Inspect the authenticated student's normalized 7D feature vector."""
    profile = ensure_student_profile(db, current_user)
    vec = user_to_vector(current_user, profile)
    return {
        "username": current_user.username,
        "preferred_language": current_user.preferred_language,
        "feature_labels": FEATURE_LABELS,
        "weights": FEATURE_WEIGHTS.tolist(),
        "vector": [round(float(x), 3) for x in vec],
    }


@router.get("/recommend", response_model=MatchRecommendResponse)
def recommend_for_squad(
    room_code: str | None = Query(default=None, description="Optional active room code"),
    limit: int = Query(default=5, ge=1, le=20),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Rank online solo students using weighted cosine similarity against the squad vector."""
    if room_code:
        room = db.query(Room).filter(Room.room_code == room_code.upper()).first()
        if not room:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Squad room not found.")
        squad_users = get_room_squad_users(db, room.id)
        if not squad_users:
            squad_users = [current_user]
        result = recommend_fourth_player(db, squad_users=squad_users, limit=limit)
        return MatchRecommendResponse(room_code=room.room_code, **result)

    result = recommend_fourth_player(db, squad_users=[current_user], limit=limit)
    return MatchRecommendResponse(room_code=None, **result)
