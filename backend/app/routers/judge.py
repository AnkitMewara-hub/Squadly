"""Code runner and submission evaluation routes (/judge)."""

from datetime import date, timedelta

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import MentorInteraction, Problem, Submission, User
from app.schemas import JudgeResultOut, RunCodeRequest, SubmissionOut, SubmitCodeRequest
from app.security import get_current_user
from app.routers.company_tracks import mark_linked_company_questions_solved
from app.services.judge_service import execute_code
from app.services.match_service import update_profile_score_on_solve

router = APIRouter(prefix="/judge", tags=["Judge & Submissions"])


def _update_streak_and_level(db: Session, user: User, problem: Problem) -> None:
    """Update daily streak, matchmaking pattern vector, and skill level on Accepted."""
    today = date.today()
    if user.last_solved_date is None:
        user.streak_count = max(1, user.streak_count)
    elif user.last_solved_date == today:
        pass
    elif user.last_solved_date == today - timedelta(days=1):
        user.streak_count += 1
    else:
        user.streak_count = 1
    user.last_solved_date = today

    pattern = problem.pattern
    topic = pattern.topic
    update_profile_score_on_solve(db, user, pattern.slug, topic.slug)

    solved_count = (
        db.query(func.count(func.distinct(Submission.problem_id)))
        .filter(Submission.user_id == user.id, Submission.verdict == "Accepted")
        .scalar()
        or 0
    )
    if solved_count >= 7:
        user.skill_level = "Advanced"
    elif solved_count >= 3:
        user.skill_level = "Intermediate"
    else:
        user.skill_level = "Beginner"


@router.post("/run", response_model=JudgeResultOut)
async def run_sample_tests(
    payload: RunCodeRequest,
    _current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Execute user code against visible sample test cases without storing a submission."""
    problem = db.query(Problem).filter(Problem.slug == payload.problem_slug).first()
    if not problem:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Problem not found.")

    result = await execute_code(
        code=payload.code,
        language=payload.language,
        problem=problem,
        use_hidden_tests=False,
        custom_cases=payload.custom_cases,
    )
    return JudgeResultOut(**result)


@router.post("/submit", response_model=JudgeResultOut)
async def submit_solution(
    payload: SubmitCodeRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Evaluate code against hidden test cases, record Submission, and update progress."""
    problem = db.query(Problem).filter(Problem.slug == payload.problem_slug).first()
    if not problem:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Problem not found.")

    result = await execute_code(
        code=payload.code,
        language=payload.language,
        problem=problem,
        use_hidden_tests=True,
    )

    submission = Submission(
        user_id=current_user.id,
        problem_id=problem.id,
        language=payload.language,
        code=payload.code,
        verdict=result["verdict"],
        approach_note=payload.approach_note.strip(),
        runtime_ms=result["runtime_ms"],
        passed_count=result["passed_count"],
        total_count=result["total_count"],
        execution_mode=result["execution_mode"],
    )
    db.add(submission)
    db.flush()

    if result["verdict"] == "Accepted":
        _update_streak_and_level(db, current_user, problem)
        mark_linked_company_questions_solved(db, current_user.id, problem.slug)
        (
            db.query(MentorInteraction)
            .filter(
                MentorInteraction.user_id == current_user.id,
                MentorInteraction.problem_id == problem.id,
                MentorInteraction.later_passed.is_(False),
            )
            .update({MentorInteraction.later_passed: True}, synchronize_session=False)
        )

    db.commit()
    db.refresh(submission)
    db.refresh(current_user)

    return JudgeResultOut(
        **result,
        submission_id=submission.id,
        streak_count=current_user.streak_count,
    )


@router.get("/submissions", response_model=list[SubmissionOut])
def list_my_submissions(
    problem_slug: str | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Return recent submissions for the authenticated user."""
    query = db.query(Submission).filter(Submission.user_id == current_user.id)
    if problem_slug:
        problem = db.query(Problem).filter(Problem.slug == problem_slug).first()
        if not problem:
            return []
        query = query.filter(Submission.problem_id == problem.id)

    rows = query.order_by(Submission.created_at.desc()).limit(20).all()
    return [
        SubmissionOut(
            id=sub.id,
            problem_id=sub.problem_id,
            problem_slug=sub.problem.slug if sub.problem else "",
            problem_title=sub.problem.title if sub.problem else "",
            language=sub.language,
            verdict=sub.verdict,
            approach_note=sub.approach_note,
            runtime_ms=sub.runtime_ms,
            passed_count=sub.passed_count,
            total_count=sub.total_count,
            execution_mode=sub.execution_mode,
            created_at=sub.created_at,
        )
        for sub in rows
    ]
