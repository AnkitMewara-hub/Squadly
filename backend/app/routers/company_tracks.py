"""Company-Wise Prep Track API routes (/company-tracks)."""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import (
    CompanyChapter,
    CompanyMockSet,
    CompanyQuestion,
    CompanyTrack,
    Problem,
    User,
    UserCompanyProgress,
)
from app.schemas import (
    CompanyChapterOut,
    CompanyCodeRunRequest,
    CompanyMockSetOut,
    CompanyQuestionDetailOut,
    CompanyQuestionSummaryOut,
    CompanyTrackDetailOut,
    CompanyTrackSummaryOut,
    JudgeResultOut,
    ToggleCompanyProgressOut,
    ToggleCompanyProgressRequest,
)
from app.security import get_current_user
from app.services.judge_service import execute_code, execute_stdin_code

router = APIRouter(prefix="/company-tracks", tags=["Company Prep Tracks"])


def _progress_map(db: Session, user_id: int) -> dict[int, UserCompanyProgress]:
    rows = db.query(UserCompanyProgress).filter(UserCompanyProgress.user_id == user_id).all()
    return {row.company_question_id: row for row in rows}


def _to_q_summary(q: CompanyQuestion, pmap: dict[int, UserCompanyProgress]) -> CompanyQuestionSummaryOut:
    entry = pmap.get(q.id)
    has_tests = bool(q.sample_cases or q.test_cases or q.linked_problem_slug)
    return CompanyQuestionSummaryOut(
        id=q.id,
        code=q.code,
        title=q.title,
        role_tag=q.role_tag,
        pattern_tag=q.pattern_tag,
        difficulty=q.difficulty,
        complexity_target=q.complexity_target,
        description=q.description,
        is_stdin_mode=q.is_stdin_mode,
        has_runnable_tests=has_tests,
        sql_or_cs_answer=q.sql_or_cs_answer,
        linked_problem_slug=q.linked_problem_slug,
        status=entry.status if entry else "todo",
        solved_at=entry.solved_at if entry else None,
    )


def mark_linked_company_questions_solved(db: Session, user_id: int, problem_slug: str) -> None:
    """Auto-mark CompanyQuestion rows solved when their linked DSA problem gets Accepted."""
    linked = (
        db.query(CompanyQuestion)
        .filter(CompanyQuestion.linked_problem_slug == problem_slug)
        .all()
    )
    if not linked:
        return
    now = datetime.now(timezone.utc)
    for cq in linked:
        entry = (
            db.query(UserCompanyProgress)
            .filter(
                UserCompanyProgress.user_id == user_id,
                UserCompanyProgress.company_question_id == cq.id,
            )
            .first()
        )
        if not entry:
            db.add(
                UserCompanyProgress(
                    user_id=user_id,
                    company_question_id=cq.id,
                    status="solved",
                    solved_at=now,
                )
            )
        elif entry.status != "solved":
            entry.status = "solved"
            entry.solved_at = now


@router.get("", response_model=list[CompanyTrackSummaryOut])
def list_company_tracks(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List all company-wise prep tracks with user's solved progress %."""
    pmap = _progress_map(db, current_user.id)
    tracks = db.query(CompanyTrack).order_by(CompanyTrack.id).all()
    out: list[CompanyTrackSummaryOut] = []
    for t in tracks:
        q_ids = [q.id for ch in t.chapters for q in ch.questions]
        total = len(q_ids)
        solved = sum(1 for qid in q_ids if pmap.get(qid) and pmap[qid].status == "solved")
        review = sum(1 for qid in q_ids if pmap.get(qid) and pmap[qid].status == "review")
        pct = int(round((solved / total) * 100)) if total else 0
        out.append(
            CompanyTrackSummaryOut(
                id=t.id,
                slug=t.slug,
                name=t.name,
                tracks=t.tracks or [],
                description=t.description,
                total_questions=total,
                solved_count=solved,
                review_count=review,
                progress_pct=pct,
                chapter_count=len(t.chapters),
                mock_count=len(t.mock_sets),
            )
        )
    return out


@router.get("/{slug}", response_model=CompanyTrackDetailOut)
def get_company_track(
    slug: str,
    role: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    q: str | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Return full chapters, questions, mock sets, and user completion status."""
    track = db.query(CompanyTrack).filter(CompanyTrack.slug == slug).first()
    if not track:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Company track not found.")

    pmap = _progress_map(db, current_user.id)
    all_q_by_code: dict[str, CompanyQuestionSummaryOut] = {}
    all_q_ids: list[int] = []
    chapters_out: list[CompanyChapterOut] = []
    needle = (q or "").strip().lower()

    for ch in track.chapters:
        all_ch_items = [_to_q_summary(item, pmap) for item in ch.questions]
        for item_out in all_ch_items:
            all_q_by_code[item_out.code] = item_out
            all_q_ids.append(item_out.id)

        filtered_items = all_ch_items
        if role and role.lower() != "all":
            filtered_items = [i for i in filtered_items if i.role_tag.lower() == role.lower()]
        if status_filter and status_filter.lower() != "all":
            filtered_items = [i for i in filtered_items if i.status.lower() == status_filter.lower()]
        if needle:
            filtered_items = [
                i for i in filtered_items
                if needle in i.title.lower() or needle in i.code.lower() or needle in i.pattern_tag.lower()
            ]

        chapters_out.append(
            CompanyChapterOut(
                id=ch.id,
                chapter_number=ch.chapter_number,
                title=ch.title,
                subtitle=ch.subtitle,
                is_interview_only=ch.is_interview_only,
                total_count=len(all_ch_items),
                solved_count=sum(1 for i in all_ch_items if i.status == "solved"),
                questions=filtered_items,
            )
        )

    total = len(all_q_ids)
    solved = sum(1 for qid in all_q_ids if pmap.get(qid) and pmap[qid].status == "solved")
    review = sum(1 for qid in all_q_ids if pmap.get(qid) and pmap[qid].status == "review")
    pct = int(round((solved / total) * 100)) if total else 0

    mocks_out = [
        CompanyMockSetOut(
            id=m.id,
            code=m.code,
            title=m.title,
            subtitle=m.subtitle,
            role_target=m.role_target,
            duration_minutes=m.duration_minutes,
            question_codes=m.question_codes or [],
            questions=[all_q_by_code[c] for c in (m.question_codes or []) if c in all_q_by_code],
        )
        for m in track.mock_sets
    ]

    return CompanyTrackDetailOut(
        id=track.id,
        slug=track.slug,
        name=track.name,
        tracks=track.tracks or [],
        description=track.description,
        total_questions=total,
        solved_count=solved,
        review_count=review,
        progress_pct=pct,
        chapters=chapters_out,
        mock_sets=mocks_out,
    )


@router.get("/{slug}/mocks", response_model=list[CompanyMockSetOut])
def get_company_mocks(
    slug: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Return the timed mock sets for a company track."""
    track = db.query(CompanyTrack).filter(CompanyTrack.slug == slug).first()
    if not track:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Company track not found.")

    pmap = _progress_map(db, current_user.id)
    q_by_code = {
        q.code: _to_q_summary(q, pmap)
        for ch in track.chapters
        for q in ch.questions
    }
    return [
        CompanyMockSetOut(
            id=m.id,
            code=m.code,
            title=m.title,
            subtitle=m.subtitle,
            role_target=m.role_target,
            duration_minutes=m.duration_minutes,
            question_codes=m.question_codes or [],
            questions=[q_by_code[c] for c in (m.question_codes or []) if c in q_by_code],
        )
        for m in track.mock_sets
    ]


@router.get("/questions/{question_id}", response_model=CompanyQuestionDetailOut)
def get_company_question(
    question_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Return full question details including stdin starter code & sample cases."""
    q = db.query(CompanyQuestion).filter(CompanyQuestion.id == question_id).first()
    if not q:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Company question not found.")
    pmap = _progress_map(db, current_user.id)
    summary = _to_q_summary(q, pmap)
    ch: CompanyChapter = q.chapter
    track: CompanyTrack = ch.company_track

    starter_code = q.starter_code or {}
    sample_cases = q.sample_cases or []
    hidden_count = len(q.test_cases or [])
    description = q.description
    is_stdin = q.is_stdin_mode

    if q.linked_problem_slug and not (sample_cases or q.test_cases):
        prob = db.query(Problem).filter(Problem.slug == q.linked_problem_slug).first()
        if prob:
            is_stdin = False
            description = prob.statement or description
            starter_code = prob.starter_code or starter_code
            sample_cases = prob.sample_cases or []
            hidden_count = len(prob.test_cases or [])

    summary_data = summary.model_dump()
    summary_data["is_stdin_mode"] = is_stdin
    summary_data["description"] = description

    return CompanyQuestionDetailOut(
        **summary_data,
        company_slug=track.slug,
        company_name=track.name,
        chapter_number=ch.chapter_number,
        chapter_title=ch.title,
        starter_code=starter_code,
        sample_cases=sample_cases,
        hidden_test_count=hidden_count,
    )


@router.post("/questions/{question_id}/toggle", response_model=ToggleCompanyProgressOut)
def toggle_company_question_progress(
    question_id: int,
    payload: ToggleCompanyProgressRequest | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Toggle a question between solved / todo (or set explicit status)."""
    q = db.query(CompanyQuestion).filter(CompanyQuestion.id == question_id).first()
    if not q:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Company question not found.")

    entry = (
        db.query(UserCompanyProgress)
        .filter(
            UserCompanyProgress.user_id == current_user.id,
            UserCompanyProgress.company_question_id == q.id,
        )
        .first()
    )
    if payload and payload.status is not None:
        next_status = payload.status
    else:
        next_status = "todo" if (entry and entry.status == "solved") else "solved"

    now = datetime.now(timezone.utc) if next_status == "solved" else None
    if not entry:
        entry = UserCompanyProgress(
            user_id=current_user.id,
            company_question_id=q.id,
            status=next_status,
            solved_at=now,
        )
        db.add(entry)
    else:
        entry.status = next_status
        entry.solved_at = now

    db.commit()
    db.refresh(entry)
    return ToggleCompanyProgressOut(
        question_id=q.id,
        code=q.code,
        status=entry.status,
        solved_at=entry.solved_at,
    )


@router.post("/questions/{question_id}/run", response_model=JudgeResultOut)
async def run_company_question(
    question_id: int,
    payload: CompanyCodeRunRequest,
    _current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Run code against visible sample cases (raw stdin mode or linked DSA problem)."""
    q = db.query(CompanyQuestion).filter(CompanyQuestion.id == question_id).first()
    if not q:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Company question not found.")

    if q.is_stdin_mode and (q.sample_cases or q.test_cases):
        res = execute_stdin_code(
            code=payload.code,
            language=payload.language,
            sample_cases=q.sample_cases or [],
            test_cases=q.test_cases or [],
            use_hidden_tests=False,
            custom_cases=payload.custom_cases,
        )
        return JudgeResultOut(**res)

    if q.linked_problem_slug:
        prob = db.query(Problem).filter(Problem.slug == q.linked_problem_slug).first()
        if prob:
            res = await execute_code(
                code=payload.code,
                language=payload.language,
                problem=prob,
                use_hidden_tests=False,
                custom_cases=payload.custom_cases,
            )
            return JudgeResultOut(**res)

    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail="This question does not have runnable sample test cases yet.",
    )


@router.post("/questions/{question_id}/submit", response_model=JudgeResultOut)
async def submit_company_question(
    question_id: int,
    payload: CompanyCodeRunRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Evaluate hidden tests and auto-mark UserCompanyProgress as solved on Accepted."""
    q = db.query(CompanyQuestion).filter(CompanyQuestion.id == question_id).first()
    if not q:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Company question not found.")

    if q.is_stdin_mode and (q.sample_cases or q.test_cases):
        res = execute_stdin_code(
            code=payload.code,
            language=payload.language,
            sample_cases=q.sample_cases or [],
            test_cases=q.test_cases or [],
            use_hidden_tests=True,
        )
    elif q.linked_problem_slug:
        prob = db.query(Problem).filter(Problem.slug == q.linked_problem_slug).first()
        if not prob:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Linked problem not found.")
        res = await execute_code(
            code=payload.code,
            language=payload.language,
            problem=prob,
            use_hidden_tests=True,
        )
    else:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This question does not have runnable test cases yet.",
        )

    if res["verdict"] == "Accepted":
        entry = (
            db.query(UserCompanyProgress)
            .filter(
                UserCompanyProgress.user_id == current_user.id,
                UserCompanyProgress.company_question_id == q.id,
            )
            .first()
        )
        now = datetime.now(timezone.utc)
        if not entry:
            db.add(UserCompanyProgress(user_id=current_user.id, company_question_id=q.id, status="solved", solved_at=now))
        else:
            entry.status = "solved"
            entry.solved_at = now
        db.commit()

    return JudgeResultOut(**res)
