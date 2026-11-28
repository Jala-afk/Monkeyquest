# Tests for the quiz engine: server-side answer checking, scoring, lives, lifelines, progression
from app.models import AnswerOption, BananaPuzzle, GameSession
from app.services import scoring


def _correct_option_id(db_session, question_id):
    with db_session() as db:
        return next(o.id for o in db.query(AnswerOption).filter_by(question_id=question_id) if o.is_correct)


def _wrong_option_id(db_session, question_id):
    with db_session() as db:
        return next(o.id for o in db.query(AnswerOption).filter_by(question_id=question_id) if not o.is_correct)


def _first_level_id(client, auth):
    return client.get("/api/worlds", headers=auth).json()[0]["levels"][0]["id"]


def play_level_perfectly(client, auth, db_session, level_id):
    session_id = client.post("/api/game/start", json={"mode": "adventure", "level_id": level_id},
                             headers=auth).json()["session_id"]
    while True:
        q = client.get(f"/api/game/{session_id}/question", headers=auth).json()
        if q["finished"]:
            return q["summary"]
        if q["question"]["kind"] == "banana":
            body = {"number": 7}  # fake Banana API always answers 7
        else:
            body = {"option_id": _correct_option_id(db_session, q["question"]["id"])}
        r = client.post(f"/api/game/{session_id}/answer", json=body, headers=auth).json()
        assert r["correct"] is True
        if r["finished"]:
            return r["summary"]


def test_question_never_reveals_answer(client, auth):
    level_id = _first_level_id(client, auth)
    sid = client.post("/api/game/start", json={"mode": "adventure", "level_id": level_id},
                      headers=auth).json()["session_id"]
    r = client.get(f"/api/game/{sid}/question", headers=auth)
    assert r.status_code == 200
    assert "is_correct" not in r.text
    assert "solution" not in r.text


def test_locked_level_cannot_be_started(client, auth):
    second_level = client.get("/api/worlds", headers=auth).json()[0]["levels"][1]["id"]
    r = client.post("/api/game/start", json={"mode": "adventure", "level_id": second_level}, headers=auth)
    assert r.status_code == 403


def test_perfect_level_gives_three_stars_unlocks_next_and_achievements(client, auth, db_session):
    summary = play_level_perfectly(client, auth, db_session, _first_level_id(client, auth))
    assert summary["passed"] is True
    assert summary["stars"] == 3
    assert summary["bananas_earned"] > 0
    codes = {a["code"] for a in summary["achievements"]}
    assert {"first_steps", "level_up", "perfectionist"} <= codes

    world = client.get("/api/worlds", headers=auth).json()[0]
    assert world["levels"][0]["completed"] is True
    assert world["levels"][1]["unlocked"] is True

    profile = client.get("/api/profile/me", headers=auth).json()
    assert profile["user"]["profile"]["bananas"] >= summary["bananas_earned"]


def test_wrong_answers_lose_lives_and_end_game(client, auth, db_session):
    sid = client.post("/api/game/start", json={"mode": "survival"}, headers=auth).json()["session_id"]
    for expected_lives in (2, 1, 0):
        q = client.get(f"/api/game/{sid}/question", headers=auth).json()
        if q["question"]["kind"] == "banana":
            body = {"number": 0}
        else:
            body = {"option_id": _wrong_option_id(db_session, q["question"]["id"])}
        r = client.post(f"/api/game/{sid}/answer", json=body, headers=auth).json()
        assert r["correct"] is False
        assert r["lives"] == expected_lives
    assert r["finished"] is True
    assert r["summary"]["status"] == "failed"


def test_answer_must_belong_to_question(client, auth, db_session):
    sid = client.post("/api/game/start", json={"mode": "daily"}, headers=auth).json()["session_id"]
    client.get(f"/api/game/{sid}/question", headers=auth)
    r = client.post(f"/api/game/{sid}/answer", json={"option_id": 999999}, headers=auth)
    assert r.status_code == 400


def test_cannot_play_someone_elses_game(client, auth):
    from tests.conftest import register
    other = register(client, "otherplayer")
    sid = client.post("/api/game/start", json={"mode": "banana"}, headers=auth).json()["session_id"]
    assert client.get(f"/api/game/{sid}/question", headers=other).status_code == 404


def test_fifty_fifty_removes_two_wrong_options(client, auth, db_session):
    sid = client.post("/api/game/start", json={"mode": "time_attack"}, headers=auth).json()["session_id"]
    # find a multiple-choice question (skip true/false ones)
    for _ in range(10):
        q = client.get(f"/api/game/{sid}/question", headers=auth).json()
        if q["question"]["qtype"] == "multiple_choice":
            break
        client.post(f"/api/game/{sid}/answer",
                    json={"option_id": _correct_option_id(db_session, q["question"]["id"])}, headers=auth)
    r = client.post(f"/api/game/{sid}/lifeline", json={"type": "fifty"}, headers=auth).json()
    assert len(r["removed_option_ids"]) == 2
    correct = _correct_option_id(db_session, q["question"]["id"])
    assert correct not in r["removed_option_ids"]
    q2 = client.get(f"/api/game/{sid}/question", headers=auth).json()
    assert len(q2["question"]["options"]) == 2


def test_banana_mode_uses_api_puzzle_and_hint(client, auth, db_session):
    sid = client.post("/api/game/start", json={"mode": "banana"}, headers=auth).json()["session_id"]
    q = client.get(f"/api/game/{sid}/question", headers=auth).json()
    assert q["question"]["kind"] == "banana"
    assert q["question"]["image_url"] == "https://example.com/puzzle.png"
    hint = client.post(f"/api/game/{sid}/lifeline", json={"type": "hint"}, headers=auth).json()
    assert "odd" in hint["hint_text"] and "5 or more" in hint["hint_text"]
    r = client.post(f"/api/game/{sid}/answer", json={"number": 7}, headers=auth).json()
    assert r["correct"] is True and r["bananas"] >= 3


def test_timer_is_enforced_on_server(client, auth, db_session):
    from datetime import timedelta
    from app.database import utcnow
    sid = client.post("/api/game/start", json={"mode": "banana"}, headers=auth).json()["session_id"]
    client.get(f"/api/game/{sid}/question", headers=auth)
    with db_session() as db:  # pretend the question started 2 minutes ago
        s = db.get(GameSession, sid)
        s.current_started_at = utcnow() - timedelta(minutes=2)
        db.commit()
    r = client.post(f"/api/game/{sid}/answer", json={"number": 7}, headers=auth).json()
    assert r["correct"] is False and r["timed_out"] is True


def test_banana_api_fallback_when_offline(monkeypatch):
    import httpx
    from app.services import banana_api

    def broken_get(*args, **kwargs):
        raise httpx.ConnectError("offline")

    monkeypatch.setattr(banana_api.httpx, "get", broken_get)
    puzzle = banana_api.fetch_puzzle()
    assert puzzle.source == "fallback"
    assert 0 <= puzzle.solution <= 9 and "?" in puzzle.fallback_text


def test_scoring_rules():
    assert scoring.streak_bonus(2) == 0
    assert scoring.streak_bonus(3) == 25
    assert scoring.streak_bonus(100) == scoring.MAX_STREAK_BONUS
    assert scoring.points_for_correct(1, 20, 20, 1, False) == 150
    assert scoring.stars_for(1.0, True) == 3
    assert scoring.stars_for(0.5, False) == 0


def test_leaderboard_and_shop(client, auth, db_session):
    play_level_perfectly(client, auth, db_session, _first_level_id(client, auth))
    board = client.get("/api/leaderboard?mode=adventure", headers=auth).json()
    assert board["entries"][0]["is_me"] is True
    shop = client.get("/api/shop", headers=auth).json()
    cheapest = shop["items"][0]
    r = client.post(f"/api/shop/{cheapest['code']}/buy", headers=auth)
    assert r.status_code == 200
    assert client.post(f"/api/shop/{cheapest['code']}/buy", headers=auth).status_code == 409
