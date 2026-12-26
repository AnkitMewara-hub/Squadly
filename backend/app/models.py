"""SQLAlchemy ORM models for QuadCode.

Schema hierarchy:
- Auth & Profile: User, PasswordResetToken, StudentProfile
- DSA Roadmap: Topic -> Pattern -> Problem -> Submission
- 4-Person Co-Op Rooms: Room -> RoomMember, RoomMessage
"""

from datetime import datetime, timezone

from sqlalchemy import (
    JSON,
    Boolean,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    username: Mapped[str] = mapped_column(String(50), unique=True, index=True, nullable=False)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    preferred_language: Mapped[str] = mapped_column(String(20), default="Python", nullable=False)
    skill_level: Mapped[str] = mapped_column(String(30), default="Beginner", nullable=False)
    avatar_url: Mapped[str | None] = mapped_column(String(255), nullable=True)
    bio: Mapped[str] = mapped_column(String(280), default="", nullable=False)
    college: Mapped[str] = mapped_column(String(120), default="", nullable=False)
    github_url: Mapped[str] = mapped_column(String(200), default="", nullable=False)
    streak_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    last_solved_date: Mapped[datetime | None] = mapped_column(Date, nullable=True)
    is_online: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    is_demo_peer: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    verification_token: Mapped[str | None] = mapped_column(String(128), unique=True, index=True, nullable=True)
    verification_expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    google_sub: Mapped[str | None] = mapped_column(String(128), unique=True, index=True, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    submissions: Mapped[list["Submission"]] = relationship(back_populates="user", cascade="all, delete-orphan")
    room_memberships: Mapped[list["RoomMember"]] = relationship(back_populates="user", cascade="all, delete-orphan")
    profile_vector: Mapped["StudentProfile | None"] = relationship(
        back_populates="user",
        uselist=False,
        cascade="all, delete-orphan",
    )


class StudentProfile(Base):
    """Stores per-pattern proficiency scores (0.0 - 1.0) for matchmaking vectors."""

    __tablename__ = "student_profiles"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    arrays_score: Mapped[float] = mapped_column(Float, default=0.3, nullable=False)
    two_pointers_score: Mapped[float] = mapped_column(Float, default=0.25, nullable=False)
    sliding_window_score: Mapped[float] = mapped_column(Float, default=0.2, nullable=False)
    dp_score: Mapped[float] = mapped_column(Float, default=0.15, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    user: Mapped["User"] = relationship(back_populates="profile_vector")


class PasswordResetToken(Base):
    __tablename__ = "password_reset_tokens"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    token: Mapped[str] = mapped_column(String(128), unique=True, index=True, nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    used: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class Topic(Base):
    __tablename__ = "topics"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    slug: Mapped[str] = mapped_column(String(100), unique=True, index=True, nullable=False)
    description: Mapped[str] = mapped_column(Text, default="", nullable=False)
    order_index: Mapped[int] = mapped_column(Integer, default=1, nullable=False)

    patterns: Mapped[list["Pattern"]] = relationship(
        back_populates="topic",
        cascade="all, delete-orphan",
        order_by="Pattern.order_index",
    )


class Pattern(Base):
    __tablename__ = "patterns"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    topic_id: Mapped[int] = mapped_column(ForeignKey("topics.id", ondelete="CASCADE"), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    slug: Mapped[str] = mapped_column(String(120), unique=True, index=True, nullable=False)
    description: Mapped[str] = mapped_column(Text, default="", nullable=False)
    order_index: Mapped[int] = mapped_column(Integer, default=1, nullable=False)

    topic: Mapped["Topic"] = relationship(back_populates="patterns")
    problems: Mapped[list["Problem"]] = relationship(
        back_populates="pattern",
        cascade="all, delete-orphan",
        order_by="Problem.level",
    )


class Problem(Base):
    __tablename__ = "problems"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    pattern_id: Mapped[int] = mapped_column(ForeignKey("patterns.id", ondelete="CASCADE"), nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(180), nullable=False)
    slug: Mapped[str] = mapped_column(String(180), unique=True, index=True, nullable=False)
    level: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    difficulty: Mapped[str] = mapped_column(String(20), default="Easy", nullable=False)
    statement: Mapped[str] = mapped_column(Text, nullable=False)
    constraints: Mapped[str] = mapped_column(Text, default="", nullable=False)
    sample_cases: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    test_cases: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    starter_code: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)
    hints: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    optimal_complexity: Mapped[str] = mapped_column(String(120), default="", nullable=False)
    function_name: Mapped[str] = mapped_column(String(80), default="solve", nullable=False)

    pattern: Mapped["Pattern"] = relationship(back_populates="problems")
    submissions: Mapped[list["Submission"]] = relationship(back_populates="problem", cascade="all, delete-orphan")
    rooms: Mapped[list["Room"]] = relationship(back_populates="problem")


class Submission(Base):
    __tablename__ = "submissions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    problem_id: Mapped[int] = mapped_column(ForeignKey("problems.id", ondelete="CASCADE"), nullable=False, index=True)
    language: Mapped[str] = mapped_column(String(20), nullable=False)
    code: Mapped[str] = mapped_column(Text, nullable=False)
    verdict: Mapped[str] = mapped_column(String(40), nullable=False)
    approach_note: Mapped[str] = mapped_column(Text, default="", nullable=False)
    runtime_ms: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    passed_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    total_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    execution_mode: Mapped[str] = mapped_column(String(30), default="fallback", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    user: Mapped["User"] = relationship(back_populates="submissions")
    problem: Mapped["Problem"] = relationship(back_populates="submissions")


class Room(Base):
    __tablename__ = "rooms"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    room_code: Mapped[str] = mapped_column(String(12), unique=True, index=True, nullable=False)
    start_key: Mapped[str] = mapped_column(String(12), default="", nullable=False)
    problem_id: Mapped[int] = mapped_column(ForeignKey("problems.id", ondelete="CASCADE"), nullable=False, index=True)
    created_by: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    status: Mapped[str] = mapped_column(String(20), default="lobby", nullable=False)  # lobby | active | review | closed
    phase: Mapped[str] = mapped_column(String(20), default="solo_solve", nullable=False)  # solo_solve | peer_review
    phase_started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    phase_duration_seconds: Mapped[int] = mapped_column(Integer, default=1800, nullable=False)  # 30 min solo, 900 review
    max_members: Mapped[int] = mapped_column(Integer, default=4, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    problem: Mapped["Problem"] = relationship(back_populates="rooms")
    members: Mapped[list["RoomMember"]] = relationship(
        back_populates="room",
        cascade="all, delete-orphan",
        order_by="RoomMember.joined_at",
    )
    messages: Mapped[list["RoomMessage"]] = relationship(
        back_populates="room",
        cascade="all, delete-orphan",
        order_by="RoomMessage.created_at",
    )


class RoomMember(Base):
    __tablename__ = "room_members"
    __table_args__ = (UniqueConstraint("room_id", "user_id", name="uq_room_user"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    room_id: Mapped[int] = mapped_column(ForeignKey("rooms.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    status: Mapped[str] = mapped_column(String(20), default="solving", nullable=False)  # solving | stuck | ready | done
    approach_submitted: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    approach_note: Mapped[str] = mapped_column(Text, default="", nullable=False)
    stuck_point: Mapped[str] = mapped_column(Text, default="", nullable=False)
    time_complexity: Mapped[str] = mapped_column(String(60), default="", nullable=False)
    space_complexity: Mapped[str] = mapped_column(String(60), default="", nullable=False)
    joined_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    room: Mapped["Room"] = relationship(back_populates="members")
    user: Mapped["User"] = relationship(back_populates="room_memberships")


class RoomMessage(Base):
    __tablename__ = "room_messages"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    room_id: Mapped[int] = mapped_column(ForeignKey("rooms.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    message_type: Mapped[str] = mapped_column(String(20), default="chat", nullable=False)  # chat | challenge | system
    content: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    room: Mapped["Room"] = relationship(back_populates="messages")
    user: Mapped["User | None"] = relationship()


class RoomInvite(Base):
    """Outgoing room invite requiring the invitee to accept/decline via popup."""

    __tablename__ = "room_invites"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    room_id: Mapped[int] = mapped_column(ForeignKey("rooms.id", ondelete="CASCADE"), nullable=False, index=True)
    inviter_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    invitee_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    status: Mapped[str] = mapped_column(String(20), default="pending", nullable=False)  # pending | accepted | declined
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    room: Mapped["Room"] = relationship()
    inviter: Mapped["User"] = relationship(foreign_keys=[inviter_id])
    invitee: Mapped["User"] = relationship(foreign_keys=[invitee_id])


class RoomJoinRequest(Base):
    """Incoming join request requiring host approval before entering the room."""

    __tablename__ = "room_join_requests"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    room_id: Mapped[int] = mapped_column(ForeignKey("rooms.id", ondelete="CASCADE"), nullable=False, index=True)
    requester_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    status: Mapped[str] = mapped_column(String(20), default="pending", nullable=False)  # pending | approved | declined
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    room: Mapped["Room"] = relationship()
    requester: Mapped["User"] = relationship(foreign_keys=[requester_id])


class MatchQueueEntry(Base):
    """Live auto-matchmaking queue for Duo (2) and Squad (4) modes."""

    __tablename__ = "match_queue"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False, index=True)
    mode: Mapped[str] = mapped_column(String(16), default="squad", nullable=False)  # duo | squad
    target_size: Mapped[int] = mapped_column(Integer, default=4, nullable=False)  # 2 or 4
    problem_slug: Mapped[str] = mapped_column(String(180), default="pair-sum-sorted", nullable=False)
    status: Mapped[str] = mapped_column(String(20), default="searching", nullable=False)  # searching | matched
    matched_room_code: Mapped[str | None] = mapped_column(String(12), nullable=True)
    joined_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    user: Mapped["User"] = relationship()


# ---------- Timed Squad Contest Mode ----------

class Contest(Base):
    __tablename__ = "contests"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    room_code: Mapped[str] = mapped_column(String(12), unique=True, index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    host_user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    duration_minutes: Mapped[int] = mapped_column(Integer, default=45, nullable=False)
    problem_ids: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    status: Mapped[str] = mapped_column(String(20), default="waiting", nullable=False)  # waiting | live | ended
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    ends_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    participants: Mapped[list["ContestParticipant"]] = relationship(
        back_populates="contest",
        cascade="all, delete-orphan",
        order_by="ContestParticipant.joined_at",
    )
    submissions: Mapped[list["ContestSubmission"]] = relationship(
        back_populates="contest",
        cascade="all, delete-orphan",
        order_by="ContestSubmission.submitted_at",
    )


class ContestParticipant(Base):
    __tablename__ = "contest_participants"
    __table_args__ = (UniqueConstraint("contest_id", "user_id", name="uq_contest_user"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    contest_id: Mapped[int] = mapped_column(ForeignKey("contests.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    score: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    solved_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    total_penalty_minutes: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    joined_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    contest: Mapped["Contest"] = relationship(back_populates="participants")
    user: Mapped["User"] = relationship()


class ContestSubmission(Base):
    __tablename__ = "contest_submissions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    contest_id: Mapped[int] = mapped_column(ForeignKey("contests.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    problem_id: Mapped[int] = mapped_column(ForeignKey("problems.id", ondelete="CASCADE"), nullable=False, index=True)
    language: Mapped[str] = mapped_column(String(20), nullable=False)
    code: Mapped[str] = mapped_column(Text, nullable=False)
    verdict: Mapped[str] = mapped_column(String(16), nullable=False)  # AC | WA | TLE | RE
    approach_note: Mapped[str] = mapped_column(Text, default="", nullable=False)
    passed_tests: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    total_tests: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    runtime_ms: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    submitted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    contest: Mapped["Contest"] = relationship(back_populates="submissions")
    user: Mapped["User"] = relationship()
    problem: Mapped["Problem"] = relationship()


# ---------- Placement-Style Mock Test Mode ----------

class MockTest(Base):
    __tablename__ = "mock_tests"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    topic_filter: Mapped[str | None] = mapped_column(String(100), nullable=True)
    difficulty_mix: Mapped[str] = mapped_column(String(120), default="1 Easy, 1 Medium", nullable=False)
    duration_minutes: Mapped[int] = mapped_column(Integer, default=60, nullable=False)
    problem_ids: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    status: Mapped[str] = mapped_column(String(20), default="in_progress", nullable=False)  # in_progress | submitted | expired
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    ends_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    score: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    total_possible_score: Mapped[int] = mapped_column(Integer, default=200, nullable=False)

    attempts: Mapped[list["MockTestAttempt"]] = relationship(
        back_populates="mock_test",
        cascade="all, delete-orphan",
        order_by="MockTestAttempt.submitted_at",
    )


class MockTestAttempt(Base):
    __tablename__ = "mock_test_attempts"
    __table_args__ = (UniqueConstraint("mock_test_id", "problem_id", name="uq_mock_problem"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    mock_test_id: Mapped[int] = mapped_column(ForeignKey("mock_tests.id", ondelete="CASCADE"), nullable=False, index=True)
    problem_id: Mapped[int] = mapped_column(ForeignKey("problems.id", ondelete="CASCADE"), nullable=False, index=True)
    language: Mapped[str] = mapped_column(String(20), nullable=False)
    code: Mapped[str] = mapped_column(Text, default="", nullable=False)
    verdict: Mapped[str] = mapped_column(String(32), default="Unattempted", nullable=False)
    passed_tests: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    total_tests: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    time_spent_seconds: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    submitted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    mock_test: Mapped["MockTest"] = relationship(back_populates="attempts")
    problem: Mapped["Problem"] = relationship()


# ---------- Company-Wise Prep Tracks (Reusable: TCS NQT, Infosys, Accenture, ...) ----------

class CompanyTrack(Base):
    __tablename__ = "company_tracks"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    slug: Mapped[str] = mapped_column(String(80), unique=True, index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    tracks: Mapped[list] = mapped_column(JSON, default=list, nullable=False)  # e.g. ["Ninja", "Digital", "Prime"]
    description: Mapped[str] = mapped_column(Text, default="", nullable=False)
    total_questions: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    chapters: Mapped[list["CompanyChapter"]] = relationship(
        back_populates="company_track",
        cascade="all, delete-orphan",
        order_by="CompanyChapter.chapter_number",
    )
    mock_sets: Mapped[list["CompanyMockSet"]] = relationship(
        back_populates="company_track",
        cascade="all, delete-orphan",
        order_by="CompanyMockSet.order_index",
    )


class CompanyChapter(Base):
    __tablename__ = "company_chapters"
    __table_args__ = (UniqueConstraint("company_track_id", "chapter_number", name="uq_company_chapter_num"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    company_track_id: Mapped[int] = mapped_column(ForeignKey("company_tracks.id", ondelete="CASCADE"), nullable=False, index=True)
    chapter_number: Mapped[int] = mapped_column(Integer, nullable=False)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    subtitle: Mapped[str] = mapped_column(String(280), default="", nullable=False)
    is_interview_only: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    company_track: Mapped["CompanyTrack"] = relationship(back_populates="chapters")
    questions: Mapped[list["CompanyQuestion"]] = relationship(
        back_populates="chapter",
        cascade="all, delete-orphan",
        order_by="CompanyQuestion.id",
    )


class CompanyQuestion(Base):
    __tablename__ = "company_questions"
    __table_args__ = (UniqueConstraint("chapter_id", "code", name="uq_chapter_question_code"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    chapter_id: Mapped[int] = mapped_column(ForeignKey("company_chapters.id", ondelete="CASCADE"), nullable=False, index=True)
    code: Mapped[str] = mapped_column(String(20), index=True, nullable=False)  # Q0.1, Q6.1, I.1
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    role_tag: Mapped[str] = mapped_column(String(30), default="Ninja", nullable=False)  # Ninja | Digital | Prime
    pattern_tag: Mapped[str] = mapped_column(String(80), default="", nullable=False)
    difficulty: Mapped[str] = mapped_column(String(20), default="Easy", nullable=False)
    complexity_target: Mapped[str] = mapped_column(String(120), default="", nullable=False)
    description: Mapped[str] = mapped_column(Text, default="", nullable=False)
    is_stdin_mode: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    starter_code: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)
    sample_cases: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    test_cases: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    sql_or_cs_answer: Mapped[str | None] = mapped_column(Text, nullable=True)
    linked_problem_slug: Mapped[str | None] = mapped_column(String(180), nullable=True)

    chapter: Mapped["CompanyChapter"] = relationship(back_populates="questions")
    progress_entries: Mapped[list["UserCompanyProgress"]] = relationship(
        back_populates="question",
        cascade="all, delete-orphan",
    )


class CompanyMockSet(Base):
    __tablename__ = "company_mock_sets"
    __table_args__ = (UniqueConstraint("company_track_id", "code", name="uq_company_mock_code"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    company_track_id: Mapped[int] = mapped_column(ForeignKey("company_tracks.id", ondelete="CASCADE"), nullable=False, index=True)
    code: Mapped[str] = mapped_column(String(24), nullable=False)  # MOCK-1, MOCK-2, MOCK-3
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    subtitle: Mapped[str] = mapped_column(String(240), default="", nullable=False)
    role_target: Mapped[str] = mapped_column(String(40), default="Ninja / Digital", nullable=False)
    duration_minutes: Mapped[int] = mapped_column(Integer, default=75, nullable=False)
    question_codes: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    order_index: Mapped[int] = mapped_column(Integer, default=1, nullable=False)

    company_track: Mapped["CompanyTrack"] = relationship(back_populates="mock_sets")


class UserCompanyProgress(Base):
    __tablename__ = "user_company_progress"
    __table_args__ = (UniqueConstraint("user_id", "company_question_id", name="uq_user_company_q"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    company_question_id: Mapped[int] = mapped_column(ForeignKey("company_questions.id", ondelete="CASCADE"), nullable=False, index=True)
    status: Mapped[str] = mapped_column(String(20), default="todo", nullable=False)  # todo | solved | review
    solved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    question: Mapped["CompanyQuestion"] = relationship(back_populates="progress_entries")


class MentorInteraction(Base):
    """Logs AI DSA Mentor usage & rate limits without storing names/emails."""

    __tablename__ = "mentor_interactions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    problem_id: Mapped[int] = mapped_column(ForeignKey("problems.id", ondelete="CASCADE"), nullable=False, index=True)
    hint_level: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    latency_ms: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    input_tokens: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    output_tokens: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    still_confused: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    later_passed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False, index=True)
