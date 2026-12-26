"""End-to-end API tests for QuadCode backend."""

import os
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

# Isolate tests in a temporary SQLite DB before importing app modules
TEST_DB_PATH = Path(__file__).parent / "test_quadcode.db"
os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB_PATH.as_posix()}"
os.environ["JUDGE_PROVIDER"] = "mock"
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.database import Base, SessionLocal, engine, init_db
from app.main import app
from app.seed_dsa import seed_database


@pytest.fixture(scope="module")
def client():
    if TEST_DB_PATH.exists():
        TEST_DB_PATH.unlink()
    init_db()
    with SessionLocal() as db:
        seed_database(db)
        # Re-run to verify idempotency
        second = seed_database(db)
        assert second["created_topics"] == 0
        assert second["created_patterns"] == 0
        assert second["created_problems"] == 0

    with TestClient(app) as tc:
        yield tc

    engine.dispose()
    if TEST_DB_PATH.exists():
        TEST_DB_PATH.unlink()


def _extract_token(verify_url: str) -> str:
    return verify_url.split("token=", 1)[1]


def _register_and_auth(client: TestClient, username: str, email: str, language: str = "Python") -> dict:
    gmail = email if email.lower().endswith("@gmail.com") else f"{email.split('@')[0]}@gmail.com"
    resp = client.post(
        "/auth/register",
        json={
            "name": username.title(),
            "username": username,
            "email": gmail,
            "password": "StrongPassword123",
            "preferred_language": language,
        },
    )
    assert resp.status_code == 201, resp.text
    body = resp.json()
    assert "access_token" not in body
    assert body["is_verified"] is False
    token_param = _extract_token(body["dev_verification_url"])

    verify_resp = client.get(f"/auth/verify-email?token={token_param}")
    assert verify_resp.status_code == 200, verify_resp.text

    login_resp = client.post(
        "/auth/login",
        json={"identifier": username, "password": "StrongPassword123"},
    )
    assert login_resp.status_code == 200, login_resp.text
    token = login_resp.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_health(client: TestClient):
    resp = client.get("/health")
    assert resp.status_code == 200
    assert resp.json()["status"] == "ok"


def test_auth_flow_and_password_reset(client: TestClient):
    headers = _register_and_auth(client, "alice_dev", "alice@gmail.com", "Python")

    me = client.get("/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["username"] == "alice_dev"
    assert me.json()["is_verified"] is True

    # Forgot + reset password flow
    forgot = client.post("/auth/forgot-password", json={"email": "alice@gmail.com"})
    assert forgot.status_code == 200
    reset_token = forgot.json()["dev_reset_token"]

    reset = client.post(
        "/auth/reset-password",
        json={"token": reset_token, "new_password": "NewPassword456"},
    )
    assert reset.status_code == 200

    # Login works with new password
    login = client.post("/auth/login", json={"identifier": "alice_dev", "password": "NewPassword456"})
    assert login.status_code == 200
    assert "access_token" in login.json()

    # Profile details update
    updated = client.patch(
        "/auth/profile",
        headers=headers,
        json={"bio": "Learning DSA patterns", "college": "NIT", "github_url": "https://github.com/alice"},
    )
    assert updated.status_code == 200
    assert updated.json()["bio"] == "Learning DSA patterns"
    assert updated.json()["college"] == "NIT"

    # Profile photo upload & removal (tiny valid PNG header)
    tiny_png = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x02\x00\x00\x00\x90wS\xde"
    up = client.post("/auth/avatar", headers=headers, files={"file": ("me.png", tiny_png, "image/png")})
    assert up.status_code == 200
    assert up.json()["avatar_url"].startswith("/uploads/avatars/")

    removed = client.delete("/auth/avatar", headers=headers)
    assert removed.status_code == 200
    assert removed.json()["avatar_url"] is None


def test_dsa_roadmap_and_judge_execution(client: TestClient):
    headers = _register_and_auth(client, "bob_py", "bob@test.dev", "Python")

    topics = client.get("/dsa/topics", headers=headers)
    assert topics.status_code == 200
    assert any(t["slug"] == "arrays" and t["pattern_count"] >= 6 for t in topics.json())
    assert len(topics.json()) >= 8

    patterns = client.get("/dsa/patterns/arrays", headers=headers)
    assert patterns.status_code == 200
    assert len(patterns.json()) >= 6

    problems = client.get("/dsa/problems/two-pointers", headers=headers)
    assert problems.status_code == 200
    assert len(problems.json()) == 3

    detail = client.get("/dsa/problem/pair-sum-sorted", headers=headers)
    assert detail.status_code == 200
    assert detail.json()["function_name"] == "solve"

    # Valid Python solution should pass sample & hidden tests
    good_code = """
def solve(numbers, target):
    left, right = 0, len(numbers) - 1
    while left < right:
        s = numbers[left] + numbers[right]
        if s == target:
            return [left + 1, right + 1]
        if s < target:
            left += 1
        else:
            right -= 1
    return []
"""
    run_resp = client.post(
        "/judge/run",
        headers=headers,
        json={"problem_slug": "pair-sum-sorted", "language": "Python", "code": good_code},
    )
    assert run_resp.status_code == 200
    assert run_resp.json()["verdict"] == "Accepted"

    sub_resp = client.post(
        "/judge/submit",
        headers=headers,
        json={
            "problem_slug": "pair-sum-sorted",
            "language": "Python",
            "code": good_code,
            "approach_note": "Opposite-end two pointers using sorted monotonicity.",
        },
    )
    assert sub_resp.status_code == 200
    assert sub_resp.json()["verdict"] == "Accepted"
    assert sub_resp.json()["streak_count"] >= 1

    # Blocked unsafe import rejected cleanly
    unsafe = client.post(
        "/judge/run",
        headers=headers,
        json={"problem_slug": "pair-sum-sorted", "language": "Python", "code": "import os\ndef solve(a,b): return []"},
    )
    assert unsafe.status_code == 200
    assert unsafe.json()["verdict"] == "Runtime Error"


def test_squad_room_blind_approach_lock_and_matchmaking(client: TestClient):
    h1 = _register_and_auth(client, "charlie_py", "charlie@test.dev", "Python")
    h2 = _register_and_auth(client, "dana_py", "dana@test.dev", "Python")

    created = client.post("/squad/rooms", headers=h1, json={"problem_slug": "container-with-most-water"})
    assert created.status_code == 201
    room_code = created.json()["room_code"]
    assert created.json()["status"] == "lobby"
    start_key = created.json()["start_key"]
    assert start_key and len(start_key) >= 4

    joined = client.post(f"/squad/rooms/{room_code}/join", headers=h2)
    assert joined.status_code == 200
    # Outsider joining now requires host approval first!
    assert joined.json()["approval_required"] is True
    assert joined.json()["joined"] is False
    req_id = joined.json()["request"]["id"]

    # Host sees pending join request in notifications
    pending_host = client.get("/squad/notifications/pending", headers=h1).json()
    assert any(r["id"] == req_id and r["requester_username"] == "dana_py" for r in pending_host["join_requests"])

    # Host approves Dana
    approved = client.post(f"/squad/join-requests/{req_id}/approve", headers=h1)
    assert approved.status_code == 200
    assert any(m["username"] == "dana_py" for m in approved.json()["room"]["members"])

    # Non-host MUST NOT see the secret start_key
    dana_lobby = client.get(f"/squad/rooms/{room_code}", headers=h2).json()
    assert dana_lobby["start_key"] is None

    # Wrong start key is rejected
    bad_start = client.post(f"/squad/rooms/{room_code}/start", headers=h1, json={"start_key": "WRONG1"})
    assert bad_start.status_code == 400

    # Correct start key flips lobby -> active session
    good_start = client.post(f"/squad/rooms/{room_code}/start", headers=h1, json={"start_key": start_key})
    assert good_start.status_code == 200
    assert good_start.json()["status"] == "active"

    # Now test Invite Popup flow with a 3rd real user
    h3 = _register_and_auth(client, "evan_py", "evan@test.dev", "Python")
    inv = client.post(f"/squad/rooms/{room_code}/invite-by-username", headers=h1, json={"username": "evan_py"})
    assert inv.status_code == 200
    assert inv.json()["mode"] == "invite_sent"
    inv_id = inv.json()["invite"]["id"]

    pending_evan = client.get("/squad/notifications/pending", headers=h3).json()
    assert any(i["id"] == inv_id and i["room_code"] == room_code for i in pending_evan["invites"])

    accepted = client.post(f"/squad/invites/{inv_id}/accept", headers=h3)
    assert accepted.status_code == 200
    assert any(m["username"] == "evan_py" for m in accepted.json()["room"]["members"])

    # Charlie locks in approach; Dana has NOT yet submitted
    locked_in = client.post(
        f"/squad/rooms/{room_code}/approach",
        headers=h1,
        json={
            "approach_note": "Start at both ends and always move the shorter wall inward.",
            "stuck_point": "Proving why moving the taller wall can never improve area.",
            "time_complexity": "O(n)",
            "space_complexity": "O(1)",
        },
    )
    assert locked_in.status_code == 200

    # Verify server enforces Blind Approach Lock for Dana!
    dana_view = client.get(f"/squad/rooms/{room_code}", headers=h2).json()
    charlie_entry = next(m for m in dana_view["members"] if m["username"] == "charlie_py")
    assert charlie_entry["approach_submitted"] is True
    assert charlie_entry["approach_locked"] is True
    assert charlie_entry["approach_note"] is None

    # Once Dana submits, Charlie's approach unlocks
    dana_submit = client.post(
        f"/squad/rooms/{room_code}/approach",
        headers=h2,
        json={
            "approach_note": "Greedy two-pointer shrinking the limiting boundary each step.",
            "time_complexity": "O(n)",
            "space_complexity": "O(1)",
        },
    )
    assert dana_submit.status_code == 200
    charlie_unlocked = next(m for m in dana_submit.json()["members"] if m["username"] == "charlie_py")
    assert charlie_unlocked["approach_locked"] is False
    assert "shorter wall" in charlie_unlocked["approach_note"]

    # Matchmaker recommends online peers using weighted cosine similarity
    rec = client.get(f"/match/recommend?room_code={room_code}&limit=4", headers=h1)
    assert rec.status_code == 200
    data = rec.json()
    assert len(data["candidates"]) > 0
    # Because squad is Python-heavy and language is weighted higher, top match should prefer Python
    assert data["candidates"][0]["preferred_language"] == "Python"
    assert 0.0 <= data["candidates"][0]["similarity_score"] <= 1.0

    # Verify phase_started_at is UTC timezone-aware (so frontend timer never clamps to 00:00)
    assert dana_submit.json()["phase_started_at"].endswith(("Z", "+00:00"))

    # Verify WebSocket real-time chat delivery
    token1 = h1["Authorization"].split(" ")[1]
    with client.websocket_connect(f"/ws/squad/{room_code}?token={token1}") as ws:
        presence = ws.receive_json()
        assert presence["event"] == "presence"
        ws.send_json({"type": "chat", "content": "Why does moving the taller wall never help?", "message_type": "challenge"})
        msg_event = ws.receive_json()
        assert msg_event["event"] == "chat_message"
        assert msg_event["message"]["content"] == "Why does moving the taller wall never help?"
        assert msg_event["message"]["message_type"] == "challenge"


def test_auto_match_queue_duo_and_squad_fill(client: TestClient):
    h_u1 = _register_and_auth(client, "queue_p1", "qp1@test.dev", "Python")
    h_u2 = _register_and_auth(client, "queue_p2", "qp2@test.dev", "Python")

    # Player 1 joins DUO queue -> waiting (1/2)
    q1 = client.post("/match/queue/join", headers=h_u1, json={"mode": "duo", "problem_slug": "pair-sum-sorted"})
    assert q1.status_code == 200
    assert q1.json()["status"] == "searching"
    assert q1.json()["waiting_count"] == 1
    assert q1.json()["target_size"] == 2

    # Player 2 joins DUO queue -> automatically paired into a 2-person lobby!
    q2 = client.post("/match/queue/join", headers=h_u2, json={"mode": "duo", "problem_slug": "pair-sum-sorted"})
    assert q2.status_code == 200
    assert q2.json()["status"] == "matched"
    duo_code = q2.json()["matched_room_code"]
    assert duo_code

    duo_room = client.get(f"/squad/rooms/{duo_code}", headers=h_u1).json()
    assert duo_room["max_members"] == 2
    assert duo_room["status"] == "lobby"
    assert len(duo_room["members"]) == 2

    # Now test SQUAD (4P) solo queue + instant ML fill-now
    q_sq = client.post("/match/queue/join", headers=h_u1, json={"mode": "squad", "problem_slug": "container-with-most-water"})
    assert q_sq.status_code == 200
    assert q_sq.json()["status"] == "searching"

    filled = client.post("/match/queue/fill-now", headers=h_u1)
    assert filled.status_code == 200
    assert filled.json()["status"] == "matched"
    sq_code = filled.json()["matched_room_code"]

    sq_room = client.get(f"/squad/rooms/{sq_code}", headers=h_u1).json()
    assert sq_room["max_members"] == 4
    assert len(sq_room["members"]) == 4
    assert sq_room["status"] == "lobby"


def test_timed_contest_mode_and_review_lock(client: TestClient):
    h1 = _register_and_auth(client, "c_host", "chost@test.dev", "Python")
    h2 = _register_and_auth(client, "c_peer", "cpeer@test.dev", "Python")

    # Fetch a problem ID to put in the contest
    prob = client.get("/dsa/problem/pair-sum-sorted", headers=h1).json()
    pid = prob["id"]

    # Create contest
    created = client.post(
        "/contest/create",
        headers=h1,
        json={"title": "Weekend Speed Round", "duration_minutes": 30, "problem_ids": [pid]},
    )
    assert created.status_code == 201, created.text
    code = created.json()["room_code"]
    assert created.json()["status"] == "waiting"

    # Second peer joins
    joined = client.post(f"/contest/join/{code}", headers=h2)
    assert joined.status_code == 200
    assert len(joined.json()["leaderboard"]) == 2

    # Review MUST be locked before contest ends
    locked = client.get(f"/contest/{code}/review", headers=h1)
    assert locked.status_code == 403

    # Start contest clock
    started = client.post(f"/contest/{code}/start", headers=h1)
    assert started.status_code == 200
    assert started.json()["status"] == "live"
    assert started.json()["remaining_seconds"] > 1700

    # Submit AC solution
    good_code = """
def solve(numbers, target):
    l, r = 0, len(numbers) - 1
    while l < r:
        s = numbers[l] + numbers[r]
        if s == target: return [l + 1, r + 1]
        if s < target: l += 1
        else: r -= 1
    return []
"""
    sub = client.post(
        f"/contest/{code}/submit",
        headers=h2,
        json={"problem_id": pid, "language": "Python", "code": good_code, "approach_note": "Two pointers O(n)"},
    )
    assert sub.status_code == 200
    assert sub.json()["verdict"] == "AC"
    assert sub.json()["score"] == 100
    assert sub.json()["solved_count"] == 1
    assert sub.json()["leaderboard"][0]["username"] == "c_peer"

    # End contest -> unlocks peer review
    ended = client.post(f"/contest/{code}/end", headers=h1)
    assert ended.status_code == 200
    assert ended.json()["status"] == "ended"

    review = client.get(f"/contest/{code}/review", headers=h1)
    assert review.status_code == 200
    assert len(review.json()["problems"][0]["submissions"]) == 1
    assert review.json()["problems"][0]["submissions"][0]["approach_note"] == "Two pointers O(n)"


def test_mock_test_mode_and_scorecard(client: TestClient):
    headers = _register_and_auth(client, "mock_stu", "mock@test.dev", "Python")

    started = client.post(
        "/mock-test/start",
        headers=headers,
        json={
            "title": "Arrays Placement Sim",
            "duration_minutes": 45,
            "topic_filter": "arrays",
            "difficulty_mix": "1 Easy, 1 Medium",
            "problem_count": 2,
        },
    )
    assert started.status_code == 201, started.text
    test_id = started.json()["id"]
    assert started.json()["status"] == "in_progress"
    assert started.json()["remaining_seconds"] > 2600
    assert len(started.json()["problems"]) == 2

    # Active endpoint returns the running test
    active = client.get("/mock-test/active", headers=headers)
    assert active.status_code == 200
    assert active.json()["id"] == test_id

    # Submit a partial/wrong attempt for Q1
    p1_id = started.json()["problems"][0]["id"]
    sub = client.post(
        f"/mock-test/{test_id}/submit-problem",
        headers=headers,
        json={"problem_id": p1_id, "language": "Python", "code": "def solve(*args, **kwargs): return -999", "time_spent_seconds": 120},
    )
    assert sub.status_code == 200
    assert sub.json()["passed_tests"] == 0

    # Finish -> returns detailed scorecard with weak patterns + optimal explanations
    scorecard = client.post(f"/mock-test/{test_id}/finish", headers=headers)
    assert scorecard.status_code == 200
    sc_data = scorecard.json()
    assert sc_data["status"] == "submitted"
    assert sc_data["total_time_spent_seconds"] == 120
    assert len(sc_data["weak_patterns"]) >= 1
    assert sc_data["problems"][0]["optimal_complexity"]

    # History lists the finished test
    hist = client.get("/mock-test/history", headers=headers)
    assert hist.status_code == 200
    assert any(h["id"] == test_id and h["status"] == "submitted" for h in hist.json())


def test_gmail_verification_and_google_oauth_flow(client: TestClient, monkeypatch):
    from types import SimpleNamespace
    from app.routers import auth as auth_router

    # 1. Non-@gmail.com email is strictly rejected
    bad_reg = client.post(
        "/auth/register",
        json={
            "name": "Yahoo User",
            "username": "yahoo_user",
            "email": "yahoo_user@yahoo.com",
            "password": "StrongPassword123",
            "preferred_language": "Python",
        },
    )
    assert bad_reg.status_code == 400
    assert "@gmail.com" in bad_reg.json()["detail"]

    # 2. Valid @gmail.com registration creates unverified account with no JWT
    reg = client.post(
        "/auth/register",
        json={
            "name": "Gaurav Gmail",
            "username": "gaurav_gmail",
            "email": "gaurav.quad@gmail.com",
            "password": "StrongPassword123",
            "preferred_language": "Python",
        },
    )
    assert reg.status_code == 201, reg.text
    reg_body = reg.json()
    assert reg_body["is_verified"] is False
    assert "access_token" not in reg_body
    first_token = _extract_token(reg_body["dev_verification_url"])

    # 3. Unverified password login is blocked with 403
    unverified_login = client.post(
        "/auth/login",
        json={"identifier": "gaurav.quad@gmail.com", "password": "StrongPassword123"},
    )
    assert unverified_login.status_code == 403
    assert "verification" in unverified_login.json()["detail"].lower()

    # Wrong password still returns 401 (does not leak verification state)
    wrong_pw = client.post(
        "/auth/login",
        json={"identifier": "gaurav.quad@gmail.com", "password": "WrongPassword999"},
    )
    assert wrong_pw.status_code == 401

    # Mock Google OAuth settings & verify_oauth2_token
    fake_settings = SimpleNamespace(
        google_client_id="fake-client-id.apps.googleusercontent.com",
        environment="development",
    )
    monkeypatch.setattr(auth_router, "get_settings", lambda: fake_settings)

    def _mock_verify(token, _req, _aud):
        mapping = {
            "tok-unregistered": {
                "email": "stranger@gmail.com",
                "email_verified": True,
                "sub": "sub-stranger-1",
            },
            "tok-gaurav": {
                "email": "gaurav.quad@gmail.com",
                "email_verified": True,
                "sub": "sub-gaurav-1",
            },
            "tok-non-gmail": {
                "email": "corp@company.com",
                "email_verified": True,
                "sub": "sub-corp-1",
            },
        }
        if token not in mapping:
            raise ValueError("Invalid token")
        return mapping[token]

    monkeypatch.setattr(auth_router.google_id_token, "verify_oauth2_token", _mock_verify)

    # 4. New verified Google account creates 1 account and repeat login reuses it (no duplicates)
    g_new = client.post("/auth/google-login", json={"credential": "tok-unregistered"})
    assert g_new.status_code == 200
    new_user_id = g_new.json()["user"]["id"]
    assert g_new.json()["user"]["is_verified"] is True

    g_repeat = client.post("/auth/google-login", json={"credential": "tok-unregistered"})
    assert g_repeat.status_code == 200
    assert g_repeat.json()["user"]["id"] == new_user_id

    # Verified non-gmail Google Workspace account also signs in cleanly
    g_corp = client.post("/auth/google-login", json={"credential": "tok-non-gmail"})
    assert g_corp.status_code == 200
    assert g_corp.json()["user"]["email"] == "corp@company.com"

    # 5. Existing unverified email signup gets linked & verified via Google with NO duplicate
    resend = client.post("/auth/resend-verification", json={"email": "gaurav.quad@gmail.com"})
    assert resend.status_code == 200
    second_token = _extract_token(resend.json()["dev_verification_url"])
    assert second_token != first_token

    old_try = client.get(f"/auth/verify-email?token={first_token}")
    assert old_try.status_code == 400

    g_ok = client.post("/auth/google-login", json={"credential": "tok-gaurav"})
    assert g_ok.status_code == 200
    assert "access_token" in g_ok.json()
    assert g_ok.json()["user"]["email"] == "gaurav.quad@gmail.com"
    assert g_ok.json()["user"]["is_verified"] is True

    # Old verification token is now cleared after Google verified ownership
    reuse = client.get(f"/auth/verify-email?token={second_token}")
    assert reuse.status_code == 400

    # Password login still works on the same linked account
    pw_ok = client.post(
        "/auth/login",
        json={"identifier": "gaurav_gmail", "password": "StrongPassword123"},
    )
    assert pw_ok.status_code == 200
    assert pw_ok.json()["user"]["id"] == g_ok.json()["user"]["id"]

    from app.models import User
    with SessionLocal() as db:
        rows = db.query(User).filter(User.email == "gaurav.quad@gmail.com").all()
        assert len(rows) == 1 and rows[0].google_sub == "sub-gaurav-1"
        stranger_rows = db.query(User).filter(User.email == "stranger@gmail.com").all()
        assert len(stranger_rows) == 1
