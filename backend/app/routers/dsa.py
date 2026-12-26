"""Pattern-based DSA question bank routes (/dsa)."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Pattern, Problem, Submission, Topic, User
from app.schemas import PatternOut, ProblemDetailOut, ProblemSummaryOut, TopicOut
from app.security import get_current_user

router = APIRouter(prefix="/dsa", tags=["DSA Roadmap"])


def _solved_problem_ids(db: Session, user_id: int) -> set[int]:
    rows = (
        db.query(Submission.problem_id)
        .filter(Submission.user_id == user_id, Submission.verdict == "Accepted")
        .distinct()
        .all()
    )
    return {row[0] for row in rows}


def _attempts_map(db: Session, user_id: int) -> dict[int, int]:
    rows = (
        db.query(Submission.problem_id)
        .filter(Submission.user_id == user_id)
        .all()
    )
    counts: dict[int, int] = {}
    for (pid,) in rows:
        counts[pid] = counts.get(pid, 0) + 1
    return counts


@router.get("/topics", response_model=list[TopicOut])
def list_topics(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List all DSA topics with pattern counts and user progress."""
    solved_ids = _solved_problem_ids(db, current_user.id)
    topics = db.query(Topic).order_by(Topic.order_index).all()
    output: list[TopicOut] = []

    for topic in topics:
        pattern_count = len(topic.patterns)
        problem_ids = [prob.id for pat in topic.patterns for prob in pat.problems]
        solved_count = sum(1 for pid in problem_ids if pid in solved_ids)
        output.append(
            TopicOut(
                id=topic.id,
                name=topic.name,
                slug=topic.slug,
                description=topic.description,
                order_index=topic.order_index,
                pattern_count=pattern_count,
                problem_count=len(problem_ids),
                solved_count=solved_count,
            )
        )
    return output


@router.get("/patterns/{topic_slug}", response_model=list[PatternOut])
def list_patterns(
    topic_slug: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List patterns under a topic with completion progress percentages."""
    topic = db.query(Topic).filter(Topic.slug == topic_slug).first()
    if not topic:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Topic not found.")

    solved_ids = _solved_problem_ids(db, current_user.id)
    output: list[PatternOut] = []

    for pattern in topic.patterns:
        prob_ids = [p.id for p in pattern.problems]
        solved_count = sum(1 for pid in prob_ids if pid in solved_ids)
        total = len(prob_ids)
        pct = int(round((solved_count / total) * 100)) if total else 0
        output.append(
            PatternOut(
                id=pattern.id,
                topic_id=topic.id,
                topic_slug=topic.slug,
                name=pattern.name,
                slug=pattern.slug,
                description=pattern.description,
                order_index=pattern.order_index,
                problem_count=total,
                solved_count=solved_count,
                progress_pct=pct,
            )
        )
    return output


@router.get("/problems", response_model=list[ProblemSummaryOut])
def list_all_problems(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List every seeded problem across all topics and patterns in a single call."""
    solved_ids = _solved_problem_ids(db, current_user.id)
    attempts = _attempts_map(db, current_user.id)
    topics = db.query(Topic).order_by(Topic.order_index).all()

    output: list[ProblemSummaryOut] = []
    for topic in topics:
        for pattern in topic.patterns:
            for p in pattern.problems:
                output.append(
                    ProblemSummaryOut(
                        id=p.id,
                        title=p.title,
                        slug=p.slug,
                        level=p.level,
                        difficulty=p.difficulty,
                        optimal_complexity=p.optimal_complexity,
                        pattern_slug=pattern.slug,
                        pattern_name=pattern.name,
                        solved=p.id in solved_ids,
                        attempts=attempts.get(p.id, 0),
                    )
                )
    return output


@router.get("/problems/{pattern_slug}", response_model=list[ProblemSummaryOut])
def list_problems(
    pattern_slug: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List leveled problems for a specific pattern."""
    pattern = db.query(Pattern).filter(Pattern.slug == pattern_slug).first()
    if not pattern:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pattern not found.")

    solved_ids = _solved_problem_ids(db, current_user.id)
    attempts = _attempts_map(db, current_user.id)

    return [
        ProblemSummaryOut(
            id=p.id,
            title=p.title,
            slug=p.slug,
            level=p.level,
            difficulty=p.difficulty,
            optimal_complexity=p.optimal_complexity,
            pattern_slug=pattern.slug,
            pattern_name=pattern.name,
            solved=p.id in solved_ids,
            attempts=attempts.get(p.id, 0),
        )
        for p in pattern.problems
    ]


@router.get("/problem/{problem_slug}", response_model=ProblemDetailOut)
def get_problem(
    problem_slug: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Return full problem statement, sample cases, hints, and starter code templates."""
    problem = db.query(Problem).filter(Problem.slug == problem_slug).first()
    if not problem:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Problem not found.")

    solved_ids = _solved_problem_ids(db, current_user.id)
    pattern = problem.pattern
    topic = pattern.topic

    normalized_samples = [
        {
            **sc,
            "expected": sc.get("expected", sc.get("output")),
            "output": sc.get("output", sc.get("expected")),
        }
        for sc in (problem.sample_cases or [])
    ]

    return ProblemDetailOut(
        id=problem.id,
        title=problem.title,
        slug=problem.slug,
        level=problem.level,
        difficulty=problem.difficulty,
        statement=problem.statement,
        constraints=problem.constraints,
        sample_cases=normalized_samples,
        starter_code=problem.starter_code,
        hints=problem.hints,
        optimal_complexity=problem.optimal_complexity,
        function_name=problem.function_name,
        entry_function=problem.function_name,
        pattern_slug=pattern.slug,
        pattern_name=pattern.name,
        topic_slug=topic.slug,
        topic_name=topic.name,
        solved=problem.id in solved_ids,
        hidden_test_count=len(problem.test_cases or []),
    )
