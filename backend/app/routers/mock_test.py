"""Placement-Style Mock Test Mode routes (/mock-test)."""

import random
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import MockTest, MockTestAttempt, Problem, Topic, User
from app.schemas import (
    MockTestDetailOut,
    MockTestHistoryItemOut,
    MockTestProblemOut,
    MockTestScorecardOut,
    MockTestScorecardProblemOut,
    MockTestStartRequest,
    MockTestSubmitProblemRequest,
    MockTestSubmitResultOut,
)
from app.security import get_current_user
from app.services.judge_service import execute_code

router = APIRouter(prefix="/mock-test", tags=["Mock Test Mode"])


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _to_utc(dt: datetime) -> datetime:
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt


def _remaining_seconds(test: MockTest) -> int:
    """Server-authoritative countdown — refreshing the browser never resets the clock."""
    if test.status != "in_progress":
        return 0
    return max(0, int((_to_utc(test.ends_at) - _utcnow()).total_seconds()))


def _sync_expiry(db: Session, test: MockTest) -> bool:
    """Automatically mark overdue in-progress tests as `expired`."""
    if test.status == "in_progress" and _utcnow() >= _to_utc(test.ends_at):
        test.status = "expired"
        db.commit()
        db.refresh(test)
        return True
    return False


def _load_ordered_problems(db: Session, problem_ids: list[int]) -> list[Problem]:
    if not problem_ids:
        return []
    rows = db.query(Problem).filter(Problem.id.in_(problem_ids)).all()
    by_id = {p.id: p for p in rows}
    return [by_id[pid] for pid in problem_ids if pid in by_id]


def _pick_mock_problems(db: Session, topic_filter: str | None, count: int, difficulty_mix: str) -> list[Problem]:
    query = db.query(Problem)
    if topic_filter:
        topic = db.query(Topic).filter(Topic.slug == topic_filter.strip().lower()).first()
        if not topic:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Topic '{topic_filter}' not found.")
        pat_ids = [pat.id for pat in topic.patterns]
        query = query.filter(Problem.pattern_id.in_(pat_ids))

    pool = query.all()
    if not pool:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Not enough problems for selected filter.")

    easy_pool = [p for p in pool if p.difficulty == "Easy"]
    med_pool = [p for p in pool if p.difficulty == "Medium"]
    hard_pool = [p for p in pool if p.difficulty == "Hard"]
    random.shuffle(easy_pool)
    random.shuffle(med_pool)
    random.shuffle(hard_pool)

    # Parse simple mix hint (e.g. "1 Easy, 1 Medium" or "1 Easy, 1 Medium, 1 Hard")
    mix_lower = (difficulty_mix or "").lower()
    chosen: list[Problem] = []
    chosen_ids: set[int] = set()

    def _take(src: list[Problem], n: int):
        for p in src:
            if len(chosen) >= count or n <= 0:
                break
            if p.id not in chosen_ids:
                chosen.append(p)
                chosen_ids.add(p.id)
                n -= 1

    if "easy" in mix_lower:
        _take(easy_pool, 1)
    if "medium" in mix_lower:
        _take(med_pool, max(1, 2 if "2 medium" in mix_lower else 1))
    if "hard" in mix_lower:
        _take(hard_pool, 1)

    # Fill any remaining slots evenly from the rest of the pool
    remainder = [p for p in pool if p.id not in chosen_ids]
    random.shuffle(remainder)
    _take(remainder, count - len(chosen))
    return chosen


def _score_for_attempt(attempt: MockTestAttempt | None) -> int:
    if not attempt or attempt.total_tests <= 0:
        return 0
    if attempt.verdict == "Accepted":
        return 100
    return int(round((attempt.passed_tests / attempt.total_tests) * 100))


def _serialize_mock_test(db: Session, test: MockTest) -> MockTestDetailOut:
    problems = _load_ordered_problems(db, list(test.problem_ids or []))
    attempts_by_pid = {a.problem_id: a for a in test.attempts}

    # IMPORTANT: No hints or optimal_complexity are sent during an active mock test!
    problems_out: list[MockTestProblemOut] = []
    for p in problems:
        att = attempts_by_pid.get(p.id)
        if not att:
            status_label = "unattempted"
        elif att.verdict == "Accepted":
            status_label = "passed"
        else:
            status_label = "attempted"
        problems_out.append(
            MockTestProblemOut(
                id=p.id,
                slug=p.slug,
                title=p.title,
                level=p.level,
                difficulty=p.difficulty,
                pattern_name=p.pattern.name,
                pattern_slug=p.pattern.slug,
                statement=p.statement,
                constraints=p.constraints,
                sample_cases=p.sample_cases,
                starter_code=p.starter_code,
                function_name=p.function_name,
                hidden_test_count=len(p.test_cases or []),
                attempt_status=status_label,
                saved_code=att.code if att else None,
                saved_language=att.language if att else None,
                passed_tests=att.passed_tests if att else 0,
                total_tests=att.total_tests if att else 0,
                time_spent_seconds=att.time_spent_seconds if att else 0,
            )
        )

    return MockTestDetailOut(
        id=test.id,
        title=test.title,
        topic_filter=test.topic_filter,
        difficulty_mix=test.difficulty_mix,
        duration_minutes=test.duration_minutes,
        status=test.status,
        started_at=_to_utc(test.started_at),
        ends_at=_to_utc(test.ends_at),
        remaining_seconds=_remaining_seconds(test),
        score=test.score,
        total_possible_score=test.total_possible_score,
        problems=problems_out,
    )


def _build_scorecard(db: Session, test: MockTest) -> MockTestScorecardOut:
    problems = _load_ordered_problems(db, list(test.problem_ids or []))
    attempts_by_pid = {a.problem_id: a for a in test.attempts}

    breakdown: list[MockTestScorecardProblemOut] = []
    solved = 0
    total_time = 0
    weak_patterns: list[str] = []

    for p in problems:
        att = attempts_by_pid.get(p.id)
        sc = _score_for_attempt(att)
        verdict = att.verdict if att else "Unattempted"
        if verdict == "Accepted":
            solved += 1
        elif p.pattern.name not in weak_patterns:
            weak_patterns.append(p.pattern.name)

        t_spent = att.time_spent_seconds if att else 0
        total_time += t_spent

        breakdown.append(
            MockTestScorecardProblemOut(
                problem_id=p.id,
                title=p.title,
                slug=p.slug,
                difficulty=p.difficulty,
                pattern_name=p.pattern.name,
                pattern_slug=p.pattern.slug,
                verdict=verdict,
                passed_tests=att.passed_tests if att else 0,
                total_tests=att.total_tests if att else len(p.test_cases or []),
                score=sc,
                max_score=100,
                time_spent_seconds=t_spent,
                optimal_complexity=p.optimal_complexity,
                hints=p.hints or [],
                language=att.language if att else None,
                submitted_code=att.code if att else None,
            )
        )

    accuracy = int(round((test.score / test.total_possible_score) * 100)) if test.total_possible_score else 0
    return MockTestScorecardOut(
        id=test.id,
        title=test.title,
        status=test.status,
        topic_filter=test.topic_filter,
        difficulty_mix=test.difficulty_mix,
        duration_minutes=test.duration_minutes,
        started_at=_to_utc(test.started_at),
        ends_at=_to_utc(test.ends_at),
        score=test.score,
        total_possible_score=test.total_possible_score,
        accuracy_pct=accuracy,
        solved_count=solved,
        total_problems=len(problems),
        total_time_spent_seconds=total_time,
        weak_patterns=weak_patterns,
        problems=breakdown,
    )


def _get_owned_test(db: Session, test_id: int, user_id: int) -> MockTest:
    test = db.query(MockTest).filter(MockTest.id == test_id, MockTest.user_id == user_id).first()
    if not test:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Mock test not found.")
    return test


@router.post("/start", response_model=MockTestDetailOut, status_code=status.HTTP_201_CREATED)
def start_mock_test(
    payload: MockTestStartRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Generate a timed placement-style coding assessment with a strict server clock."""
    selected = _pick_mock_problems(db, payload.topic_filter, payload.problem_count, payload.difficulty_mix)
    now = _utcnow()
    ends_at = now + timedelta(minutes=payload.duration_minutes)

    test = MockTest(
        user_id=current_user.id,
        title=payload.title.strip(),
        topic_filter=payload.topic_filter,
        difficulty_mix=payload.difficulty_mix,
        duration_minutes=payload.duration_minutes,
        problem_ids=[p.id for p in selected],
        status="in_progress",
        started_at=now,
        ends_at=ends_at,
        score=0,
        total_possible_score=len(selected) * 100,
    )
    db.add(test)
    db.commit()
    db.refresh(test)
    return _serialize_mock_test(db, test)


@router.get("/active", response_model=MockTestDetailOut | None)
def get_active_mock_test(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Return the user's current in-progress mock test, auto-expiring overdue assessments."""
    tests = (
        db.query(MockTest)
        .filter(MockTest.user_id == current_user.id, MockTest.status == "in_progress")
        .order_by(MockTest.started_at.desc())
        .all()
    )
    for t in tests:
        if not _sync_expiry(db, t):
            return _serialize_mock_test(db, t)
    return None


@router.get("/history", response_model=list[MockTestHistoryItemOut])
def list_mock_test_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List past and active mock tests to track placement readiness over time."""
    tests = (
        db.query(MockTest)
        .filter(MockTest.user_id == current_user.id)
        .order_by(MockTest.started_at.desc())
        .limit(30)
        .all()
    )
    items: list[MockTestHistoryItemOut] = []
    for t in tests:
        _sync_expiry(db, t)
        items.append(
            MockTestHistoryItemOut(
                id=t.id,
                title=t.title,
                topic_filter=t.topic_filter,
                difficulty_mix=t.difficulty_mix,
                duration_minutes=t.duration_minutes,
                status=t.status,
                score=t.score,
                total_possible_score=t.total_possible_score,
                problem_count=len(t.problem_ids or []),
                started_at=_to_utc(t.started_at),
                ends_at=_to_utc(t.ends_at),
            )
        )
    return items


@router.get("/{test_id}", response_model=MockTestDetailOut)
def get_mock_test(
    test_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Return mock test questions, saved attempts, and server-authoritative remaining seconds."""
    test = _get_owned_test(db, test_id, current_user.id)
    _sync_expiry(db, test)
    return _serialize_mock_test(db, test)


@router.post("/{test_id}/submit-problem", response_model=MockTestSubmitResultOut)
async def submit_mock_problem(
    test_id: int,
    payload: MockTestSubmitProblemRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Evaluate a single problem inside an active mock test and update score/time spent."""
    test = _get_owned_test(db, test_id, current_user.id)
    if _sync_expiry(db, test) or test.status != "in_progress":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Mock test is locked (submitted or time expired).",
        )
    if payload.problem_id not in (test.problem_ids or []):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Problem is not part of this mock test.")

    problem = db.query(Problem).filter(Problem.id == payload.problem_id).first()
    if not problem:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Problem not found.")

    judge_res = await execute_code(
        code=payload.code,
        language=payload.language,
        problem=problem,
        use_hidden_tests=True,
    )

    attempt = (
        db.query(MockTestAttempt)
        .filter(MockTestAttempt.mock_test_id == test.id, MockTestAttempt.problem_id == problem.id)
        .first()
    )
    if not attempt:
        attempt = MockTestAttempt(
            mock_test_id=test.id,
            problem_id=problem.id,
            language=payload.language,
            code=payload.code,
            verdict=judge_res["verdict"],
            passed_tests=judge_res["passed_count"],
            total_tests=judge_res["total_count"],
            time_spent_seconds=payload.time_spent_seconds,
            submitted_at=_utcnow(),
        )
        db.add(attempt)
    else:
        attempt.language = payload.language
        attempt.code = payload.code
        attempt.verdict = judge_res["verdict"]
        attempt.passed_tests = judge_res["passed_count"]
        attempt.total_tests = judge_res["total_count"]
        attempt.time_spent_seconds = max(attempt.time_spent_seconds, payload.time_spent_seconds)
        attempt.submitted_at = _utcnow()

    db.flush()
    db.refresh(test)
    test.score = sum(_score_for_attempt(a) for a in test.attempts)
    db.commit()
    db.refresh(test)
    db.refresh(attempt)

    return MockTestSubmitResultOut(
        problem_id=problem.id,
        verdict=judge_res["verdict"],
        passed_tests=judge_res["passed_count"],
        total_tests=judge_res["total_count"],
        runtime_ms=judge_res["runtime_ms"],
        problem_score=_score_for_attempt(attempt),
        total_score=test.score,
        total_possible_score=test.total_possible_score,
        remaining_seconds=_remaining_seconds(test),
        message=judge_res.get("message", ""),
        results=judge_res.get("results", []),
    )


@router.post("/{test_id}/finish", response_model=MockTestScorecardOut)
def finish_mock_test(
    test_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Lock the mock test (or finalize if expired) and return the full placement scorecard."""
    test = _get_owned_test(db, test_id, current_user.id)
    if test.status == "in_progress":
        test.status = "expired" if _utcnow() >= _to_utc(test.ends_at) else "submitted"
        test.score = sum(_score_for_attempt(a) for a in test.attempts)
        db.commit()
        db.refresh(test)
    return _build_scorecard(db, test)
