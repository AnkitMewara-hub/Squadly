"""Pydantic v2 request and response schemas for QuadCode."""

from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field

LanguageType = Literal["Python", "C++", "Java"]
MemberStatusType = Literal["solving", "stuck", "ready", "done"]
RoomPhaseType = Literal["solo_solve", "peer_review"]


# ---------- Auth & User ----------

class UserRegister(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    username: str = Field(min_length=3, max_length=50, pattern=r"^[a-zA-Z0-9_.-]+$")
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)
    preferred_language: LanguageType = "Python"


class UserLogin(BaseModel):
    identifier: str = Field(description="Username or email address")
    password: str


class ProfileUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    preferred_language: LanguageType | None = None
    skill_level: str | None = Field(default=None, max_length=30)
    bio: str | None = Field(default=None, max_length=280)
    college: str | None = Field(default=None, max_length=120)
    github_url: str | None = Field(default=None, max_length=200)


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str = Field(min_length=10)
    new_password: str = Field(min_length=6, max_length=128)


class ResendVerificationRequest(BaseModel):
    email: EmailStr


class GoogleLoginRequest(BaseModel):
    credential: str = Field(min_length=10, description="Google OAuth ID token credential")


class RegisterPendingResponse(BaseModel):
    message: str
    email: EmailStr
    is_verified: bool = False
    email_sent: bool = False
    dev_verification_url: str | None = None


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    username: str
    email: EmailStr
    preferred_language: str
    skill_level: str
    avatar_url: str | None = None
    bio: str = ""
    college: str = ""
    github_url: str = ""
    is_verified: bool = False
    streak_count: int
    solved_count: int = 0
    total_submissions: int = 0
    created_at: datetime


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# ---------- DSA Roadmap ----------

class TopicOut(BaseModel):
    id: int
    name: str
    slug: str
    description: str
    order_index: int
    pattern_count: int
    problem_count: int
    solved_count: int


class PatternOut(BaseModel):
    id: int
    topic_id: int
    topic_slug: str
    name: str
    slug: str
    description: str
    order_index: int
    problem_count: int
    solved_count: int
    progress_pct: int


class ProblemSummaryOut(BaseModel):
    id: int
    title: str
    slug: str
    level: int
    difficulty: str
    optimal_complexity: str
    pattern_slug: str
    pattern_name: str
    solved: bool = False
    attempts: int = 0


class SampleCase(BaseModel):
    input: Any
    output: Any = None
    expected: Any = None
    explanation: str = ""


class ProblemDetailOut(BaseModel):
    id: int
    title: str
    slug: str
    level: int
    difficulty: str
    statement: str
    constraints: str
    sample_cases: list[SampleCase]
    starter_code: dict[str, str]
    hints: list[str]
    optimal_complexity: str
    function_name: str
    entry_function: str = ""
    pattern_slug: str
    pattern_name: str
    topic_slug: str
    topic_name: str
    solved: bool = False
    hidden_test_count: int = 0


# ---------- Judge ----------

class RunCodeRequest(BaseModel):
    problem_slug: str
    language: LanguageType
    code: str = Field(min_length=1)
    custom_cases: list[dict[str, Any]] | None = None


class SubmitCodeRequest(BaseModel):
    problem_slug: str
    language: LanguageType
    code: str = Field(min_length=1)
    approach_note: str = ""


class TestCaseResult(BaseModel):
    index: int
    case_index: int = 0
    passed: bool
    input: Any = None
    expected: Any = None
    actual: Any = None
    stdout: str = ""
    runtime_ms: float = 0.0
    is_hidden: bool = False
    input_preview: str
    expected_preview: str
    actual_preview: str
    error: str | None = ""


class JudgeResultOut(BaseModel):
    status: str = "OK"
    verdict: str
    short_verdict: str = "AC"
    passed: int = 0
    total: int = 0
    passed_count: int
    total_count: int
    runtime_ms: int
    execution_mode: str
    message: str = ""
    error: str | None = None
    first_failed_case: int | None = None
    results: list[TestCaseResult] = Field(default_factory=list)
    submission_id: int | None = None
    streak_count: int | None = None


class SubmissionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    problem_id: int
    problem_slug: str = ""
    problem_title: str = ""
    language: str
    verdict: str
    approach_note: str
    runtime_ms: int
    passed_count: int
    total_count: int
    execution_mode: str
    created_at: datetime


# ---------- Squad Rooms ----------

class RoomCreateRequest(BaseModel):
    problem_slug: str


class RoomStatusUpdate(BaseModel):
    status: MemberStatusType


class RoomPhaseUpdate(BaseModel):
    phase: RoomPhaseType


class ApproachSubmitRequest(BaseModel):
    approach_note: str = Field(min_length=10, max_length=2000)
    stuck_point: str = Field(default="", max_length=1000)
    time_complexity: str = Field(default="", max_length=60)
    space_complexity: str = Field(default="", max_length=60)


class RoomMessageCreate(BaseModel):
    content: str = Field(min_length=1, max_length=1500)
    message_type: Literal["chat", "challenge"] = "chat"


class InvitePeerRequest(BaseModel):
    user_id: int


class RoomMemberOut(BaseModel):
    id: int
    user_id: int
    username: str
    name: str
    preferred_language: str
    status: str
    approach_submitted: bool
    approach_locked: bool
    approach_note: str | None = None
    stuck_point: str | None = None
    time_complexity: str | None = None
    space_complexity: str | None = None
    joined_at: datetime
    is_me: bool = False


class RoomMessageOut(BaseModel):
    id: int
    user_id: int | None
    username: str
    message_type: str
    content: str
    created_at: datetime


class RoomSummaryOut(BaseModel):
    id: int
    room_code: str
    problem_slug: str
    problem_title: str
    difficulty: str
    pattern_name: str
    status: str
    phase: str
    member_count: int
    max_members: int
    is_member: bool = False
    created_at: datetime


class RoomStartRequest(BaseModel):
    start_key: str = Field(min_length=4, max_length=16)


class RoomDetailOut(BaseModel):
    id: int
    room_code: str
    start_key: str | None = None
    problem_id: int
    problem_slug: str
    problem_title: str
    difficulty: str
    pattern_name: str
    optimal_complexity: str
    created_by: int | None = None
    is_host: bool = False
    status: str
    phase: str
    phase_started_at: datetime
    phase_duration_seconds: int
    max_members: int
    my_approach_submitted: bool
    members: list[RoomMemberOut]
    messages: list[RoomMessageOut]
    pending_requests_count: int = 0
    created_at: datetime


class InviteByUsernameRequest(BaseModel):
    username: str = Field(min_length=1, max_length=60)


class UserSearchResultOut(BaseModel):
    id: int
    username: str
    name: str
    preferred_language: str
    skill_level: str
    is_online: bool
    is_demo_peer: bool


class RoomInviteOut(BaseModel):
    id: int
    room_id: int
    room_code: str
    problem_title: str
    difficulty: str
    pattern_name: str
    member_count: int
    max_members: int
    inviter_username: str
    inviter_name: str
    status: str
    created_at: datetime


class RoomJoinRequestOut(BaseModel):
    id: int
    room_id: int
    room_code: str
    problem_title: str
    requester_id: int
    requester_username: str
    requester_name: str
    requester_language: str
    requester_skill_level: str
    status: str
    created_at: datetime


class PendingNotificationsOut(BaseModel):
    invites: list[RoomInviteOut]
    join_requests: list[RoomJoinRequestOut]
    my_outgoing_requests: list[RoomJoinRequestOut]


# ---------- Matchmaking ----------

class MatchCandidateOut(BaseModel):
    user_id: int
    username: str
    name: str
    preferred_language: str
    skill_level: str
    similarity_score: float
    similarity_pct: int
    language_match: bool
    feature_vector: list[float]
    reason: str
    is_demo_peer: bool = False


class MatchRecommendResponse(BaseModel):
    room_code: str | None = None
    feature_labels: list[str]
    weights: list[float]
    squad_vector: list[float]
    squad_size: int
    candidates: list[MatchCandidateOut]


class QueueJoinRequest(BaseModel):
    mode: Literal["duo", "squad"] = "squad"
    problem_slug: str = "pair-sum-sorted"


class QueueMemberOut(BaseModel):
    user_id: int
    username: str
    name: str
    preferred_language: str
    skill_level: str


class QueueStatusOut(BaseModel):
    status: Literal["idle", "searching", "matched"]
    mode: Literal["duo", "squad"] | None = None
    target_size: int = 0
    problem_slug: str | None = None
    matched_room_code: str | None = None
    waiting_count: int = 0
    waiting_users: list[QueueMemberOut] = Field(default_factory=list)
    duo_searching_total: int = 0
    squad_searching_total: int = 0
    joined_at: datetime | None = None
    message: str = ""


# ---------- Timed Squad Contest Mode ----------

class ContestCreateRequest(BaseModel):
    title: str = Field(default="Squad Coding Contest", min_length=2, max_length=160)
    duration_minutes: int = Field(default=45, ge=10, le=180)
    problem_ids: list[int] = Field(min_length=1, max_length=5)


class ContestSubmitRequest(BaseModel):
    problem_id: int
    language: LanguageType
    code: str = Field(min_length=1)
    approach_note: str = Field(default="", max_length=2000)


class ContestProblemOut(BaseModel):
    id: int
    slug: str
    title: str
    level: int
    difficulty: str
    pattern_name: str
    statement: str
    constraints: str
    sample_cases: list[SampleCase]
    starter_code: dict[str, str]
    function_name: str
    hidden_test_count: int = 0


class ContestLeaderboardEntryOut(BaseModel):
    rank: int
    user_id: int
    username: str
    name: str
    preferred_language: str
    avatar_url: str | None = None
    score: int
    solved_count: int
    total_penalty_minutes: int
    problem_statuses: dict[str, str] = Field(default_factory=dict)  # str(problem_id) -> AC | WA | ...
    is_me: bool = False


class ContestSummaryOut(BaseModel):
    id: int
    room_code: str
    title: str
    duration_minutes: int
    problem_count: int
    participant_count: int
    status: str
    remaining_seconds: int
    is_participant: bool = False
    is_host: bool = False
    created_at: datetime


class ContestDetailOut(BaseModel):
    id: int
    room_code: str
    title: str
    host_user_id: int | None
    is_host: bool
    is_participant: bool
    duration_minutes: int
    status: str
    started_at: datetime | None = None
    ends_at: datetime | None = None
    remaining_seconds: int
    problems: list[ContestProblemOut]
    leaderboard: list[ContestLeaderboardEntryOut]
    created_at: datetime


class ContestSubmitResultOut(BaseModel):
    verdict: str
    raw_verdict: str
    passed_tests: int
    total_tests: int
    runtime_ms: int
    message: str = ""
    results: list[TestCaseResult] = Field(default_factory=list)
    score: int
    solved_count: int
    total_penalty_minutes: int
    remaining_seconds: int
    leaderboard: list[ContestLeaderboardEntryOut]


class ContestReviewSubmissionOut(BaseModel):
    user_id: int
    username: str
    name: str
    avatar_url: str | None = None
    language: str
    verdict: str
    passed_tests: int
    total_tests: int
    runtime_ms: int
    code: str
    approach_note: str
    submitted_at: datetime


class ContestReviewProblemOut(BaseModel):
    id: int
    title: str
    slug: str
    difficulty: str
    pattern_name: str
    optimal_complexity: str
    submissions: list[ContestReviewSubmissionOut]


class ContestReviewOut(BaseModel):
    room_code: str
    title: str
    status: str
    leaderboard: list[ContestLeaderboardEntryOut]
    problems: list[ContestReviewProblemOut]


# ---------- Placement-Style Mock Test Mode ----------

class MockTestStartRequest(BaseModel):
    title: str = Field(default="Placement Coding Mock Test", min_length=2, max_length=160)
    duration_minutes: int = Field(default=60, ge=15, le=180)
    topic_filter: str | None = Field(default=None, description="Optional topic slug e.g. arrays")
    difficulty_mix: str = Field(default="1 Easy, 1 Medium", max_length=120)
    problem_count: int = Field(default=2, ge=1, le=4)


class MockTestSubmitProblemRequest(BaseModel):
    problem_id: int
    language: LanguageType
    code: str = Field(min_length=1)
    time_spent_seconds: int = Field(default=0, ge=0, le=36000)


class MockTestProblemOut(BaseModel):
    id: int
    slug: str
    title: str
    level: int
    difficulty: str
    pattern_name: str
    pattern_slug: str
    statement: str
    constraints: str
    sample_cases: list[SampleCase]
    starter_code: dict[str, str]
    function_name: str
    hidden_test_count: int = 0
    attempt_status: str = "unattempted"  # unattempted | attempted | passed
    saved_code: str | None = None
    saved_language: str | None = None
    passed_tests: int = 0
    total_tests: int = 0
    time_spent_seconds: int = 0


class MockTestDetailOut(BaseModel):
    id: int
    title: str
    topic_filter: str | None
    difficulty_mix: str
    duration_minutes: int
    status: str
    started_at: datetime
    ends_at: datetime
    remaining_seconds: int
    score: int
    total_possible_score: int
    problems: list[MockTestProblemOut]


class MockTestSubmitResultOut(BaseModel):
    problem_id: int
    verdict: str
    passed_tests: int
    total_tests: int
    runtime_ms: int
    problem_score: int
    total_score: int
    total_possible_score: int
    remaining_seconds: int
    message: str = ""
    results: list[TestCaseResult] = Field(default_factory=list)


class MockTestScorecardProblemOut(BaseModel):
    problem_id: int
    title: str
    slug: str
    difficulty: str
    pattern_name: str
    pattern_slug: str
    verdict: str
    passed_tests: int
    total_tests: int
    score: int
    max_score: int
    time_spent_seconds: int
    optimal_complexity: str
    hints: list[str]
    language: str | None = None
    submitted_code: str | None = None


class MockTestScorecardOut(BaseModel):
    id: int
    title: str
    status: str
    topic_filter: str | None
    difficulty_mix: str
    duration_minutes: int
    started_at: datetime
    ends_at: datetime
    score: int
    total_possible_score: int
    accuracy_pct: int
    solved_count: int
    total_problems: int
    total_time_spent_seconds: int
    weak_patterns: list[str]
    problems: list[MockTestScorecardProblemOut]


class MockTestHistoryItemOut(BaseModel):
    id: int
    title: str
    topic_filter: str | None
    difficulty_mix: str
    duration_minutes: int
    status: str
    score: int
    total_possible_score: int
    problem_count: int
    started_at: datetime
    ends_at: datetime


# ---------- Company-Wise Prep Tracks ----------

class CompanyTrackSummaryOut(BaseModel):
    id: int
    slug: str
    name: str
    tracks: list[str]
    description: str
    total_questions: int
    solved_count: int
    review_count: int
    progress_pct: int
    chapter_count: int
    mock_count: int


class CompanyQuestionSummaryOut(BaseModel):
    id: int
    code: str
    title: str
    role_tag: str
    pattern_tag: str
    difficulty: str
    complexity_target: str
    description: str
    is_stdin_mode: bool
    has_runnable_tests: bool
    sql_or_cs_answer: str | None = None
    linked_problem_slug: str | None = None
    status: Literal["todo", "solved", "review"] = "todo"
    solved_at: datetime | None = None


class CompanyQuestionDetailOut(CompanyQuestionSummaryOut):
    company_slug: str
    company_name: str
    chapter_number: int
    chapter_title: str
    starter_code: dict
    sample_cases: list
    hidden_test_count: int = 0


class CompanyChapterOut(BaseModel):
    id: int
    chapter_number: int
    title: str
    subtitle: str
    is_interview_only: bool
    total_count: int
    solved_count: int
    questions: list[CompanyQuestionSummaryOut]


class CompanyMockSetOut(BaseModel):
    id: int
    code: str
    title: str
    subtitle: str
    role_target: str
    duration_minutes: int
    question_codes: list[str]
    questions: list[CompanyQuestionSummaryOut] = Field(default_factory=list)


class CompanyTrackDetailOut(BaseModel):
    id: int
    slug: str
    name: str
    tracks: list[str]
    description: str
    total_questions: int
    solved_count: int
    review_count: int
    progress_pct: int
    chapters: list[CompanyChapterOut]
    mock_sets: list[CompanyMockSetOut] = Field(default_factory=list)


class ToggleCompanyProgressRequest(BaseModel):
    status: Literal["todo", "solved", "review"] | None = None


class ToggleCompanyProgressOut(BaseModel):
    question_id: int
    code: str
    status: Literal["todo", "solved", "review"]
    solved_at: datetime | None = None


class CompanyCodeRunRequest(BaseModel):
    language: str = "Python"
    code: str = Field(min_length=1)
    custom_cases: list[dict] | None = None


# ---------- AI DSA Mentor ----------

class MentorTestResultIn(BaseModel):
    input: Any = None
    expected: Any = None
    actual: Any = None
    error: str | None = Field(default=None, max_length=1200)


class MentorRequest(BaseModel):
    problemId: int | str
    code: str = Field(default="", max_length=15000)
    testResults: list[MentorTestResultIn] = Field(default_factory=list, max_length=10)
    message: str = Field(default="", max_length=1000)
    hintLevel: int = Field(default=0, ge=0, le=3)
    stillConfused: bool = False


class MentorResponse(BaseModel):
    checked: str
    failing_case: str
    hint: str
    next_step: str
    hintLevel: int
    remainingToday: int
    interactionId: int
