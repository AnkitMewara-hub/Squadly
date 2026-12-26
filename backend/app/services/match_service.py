"""Weighted Cosine Similarity 4th-player matchmaking service.

Each student is represented as a normalized 7D feature vector:
    [Python, C++, Java, Arrays_Score, TwoPointers_Score, SlidingWindow_Score, DP_Score]

We average the existing squad members (typically 3) into a single Squad Profile
Vector, apply higher weights to language alignment than individual pattern
scores, and rank online solo peers using scikit-learn's `cosine_similarity`.
"""

from __future__ import annotations

import numpy as np
from sklearn.metrics.pairwise import cosine_similarity
from sqlalchemy.orm import Session

from app.models import RoomMember, StudentProfile, User

FEATURE_LABELS = [
    "Python",
    "C++",
    "Java",
    "Arrays_Score",
    "TwoPointers_Score",
    "SlidingWindow_Score",
    "DP_Score",
]

# Language dimensions weighted higher (2.0) than individual pattern scores (1.0)
FEATURE_WEIGHTS = np.array([2.0, 2.0, 2.0, 1.0, 1.0, 1.0, 1.0], dtype=float)


def ensure_student_profile(db: Session, user: User) -> StudentProfile:
    """Create a default StudentProfile vector row if a user doesn't have one yet."""
    profile = db.query(StudentProfile).filter(StudentProfile.user_id == user.id).first()
    if profile is None:
        profile = StudentProfile(user_id=user.id)
        db.add(profile)
        db.commit()
        db.refresh(profile)
    return profile


def user_to_vector(user: User, profile: StudentProfile | None) -> np.ndarray:
    """Convert a User + StudentProfile into the 7D normalized feature vector."""
    lang = user.preferred_language
    py = 1.0 if lang == "Python" else 0.0
    cpp = 1.0 if lang == "C++" else 0.0
    java = 1.0 if lang == "Java" else 0.0

    arr = float(profile.arrays_score) if profile else 0.3
    tp = float(profile.two_pointers_score) if profile else 0.25
    sw = float(profile.sliding_window_score) if profile else 0.2
    dp = float(profile.dp_score) if profile else 0.15

    raw = np.array([py, cpp, java, arr, tp, sw, dp], dtype=float)
    # Clip scores cleanly into [0, 1]
    return np.clip(raw, 0.0, 1.0)


def update_profile_score_on_solve(db: Session, user: User, pattern_slug: str, topic_slug: str) -> None:
    """Increment the relevant pattern score when a student solves a problem."""
    profile = ensure_student_profile(db, user)
    if topic_slug == "arrays":
        profile.arrays_score = min(1.0, round(profile.arrays_score + 0.08, 2))
    if pattern_slug == "two-pointers":
        profile.two_pointers_score = min(1.0, round(profile.two_pointers_score + 0.12, 2))
    elif pattern_slug == "sliding-window":
        profile.sliding_window_score = min(1.0, round(profile.sliding_window_score + 0.12, 2))
    elif topic_slug == "dynamic-programming" or "dp" in pattern_slug:
        profile.dp_score = min(1.0, round(profile.dp_score + 0.12, 2))
    db.add(profile)


def _explain_match(candidate: User, candidate_vec: np.ndarray, squad_vec: np.ndarray, lang_match: bool) -> str:
    reasons = []
    if lang_match:
        reasons.append(f"Matches squad language ({candidate.preferred_language})")
    else:
        reasons.append(f"Brings {candidate.preferred_language} perspective")

    pattern_names = ["Arrays", "Two Pointers", "Sliding Window", "DP"]
    diffs = np.abs(candidate_vec[3:] - squad_vec[3:])
    closest_idx = int(np.argmin(diffs))
    reasons.append(f"aligned on {pattern_names[closest_idx]}")

    if candidate_vec[3:].max() >= 0.75:
        strongest_idx = int(np.argmax(candidate_vec[3:]))
        reasons.append(f"strong in {pattern_names[strongest_idx]}")
    return " · ".join(reasons)


def recommend_fourth_player(
    db: Session,
    squad_users: list[User],
    exclude_user_ids: set[int] | None = None,
    limit: int = 5,
) -> dict:
    """Rank online solo candidates for a squad using weighted cosine similarity."""
    if not squad_users:
        return {
            "feature_labels": FEATURE_LABELS,
            "weights": FEATURE_WEIGHTS.tolist(),
            "squad_vector": [0.0] * len(FEATURE_LABELS),
            "squad_size": 0,
            "candidates": [],
        }

    # Build Squad Profile Vector = mean of current squad member vectors
    squad_vecs = []
    for member in squad_users:
        prof = ensure_student_profile(db, member)
        squad_vecs.append(user_to_vector(member, prof))

    squad_vector = np.mean(np.vstack(squad_vecs), axis=0)
    weighted_squad = (squad_vector * FEATURE_WEIGHTS).reshape(1, -1)

    excluded = set(exclude_user_ids or set()) | {u.id for u in squad_users}
    online_peers = (
        db.query(User)
        .filter(User.is_online.is_(True), ~User.id.in_(excluded))
        .all()
    )

    if not online_peers:
        return {
            "feature_labels": FEATURE_LABELS,
            "weights": FEATURE_WEIGHTS.tolist(),
            "squad_vector": [round(float(x), 3) for x in squad_vector],
            "squad_size": len(squad_users),
            "candidates": [],
        }

    peer_vecs = []
    for peer in online_peers:
        prof = ensure_student_profile(db, peer)
        peer_vecs.append(user_to_vector(peer, prof))

    peer_matrix = np.vstack(peer_vecs)
    weighted_peers = peer_matrix * FEATURE_WEIGHTS

    scores = cosine_similarity(weighted_squad, weighted_peers)[0]
    dominant_lang_idx = int(np.argmax(squad_vector[:3]))
    squad_langs = ["Python", "C++", "Java"]
    dominant_lang = squad_langs[dominant_lang_idx]

    ranked = []
    for peer, raw_vec, score in zip(online_peers, peer_vecs, scores):
        score_f = float(np.clip(score, 0.0, 1.0))
        lang_match = peer.preferred_language == dominant_lang
        ranked.append({
            "user_id": peer.id,
            "username": peer.username,
            "name": peer.name,
            "preferred_language": peer.preferred_language,
            "skill_level": peer.skill_level,
            "similarity_score": round(score_f, 4),
            "similarity_pct": int(round(score_f * 100)),
            "language_match": lang_match,
            "feature_vector": [round(float(x), 2) for x in raw_vec],
            "reason": _explain_match(peer, raw_vec, squad_vector, lang_match),
            "is_demo_peer": bool(peer.is_demo_peer),
        })

    ranked.sort(key=lambda c: (-c["similarity_score"], c["username"]))
    return {
        "feature_labels": FEATURE_LABELS,
        "weights": FEATURE_WEIGHTS.tolist(),
        "squad_vector": [round(float(x), 3) for x in squad_vector],
        "squad_size": len(squad_users),
        "candidates": ranked[:limit],
    }


def get_room_squad_users(db: Session, room_id: int) -> list[User]:
    """Helper returning User objects currently in a study room."""
    members = db.query(RoomMember).filter(RoomMember.room_id == room_id).all()
    return [m.user for m in members if m.user is not None]
