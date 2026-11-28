# Tests for friends and friend challenges
from tests.conftest import register
from tests.test_game import _correct_option_id, _wrong_option_id


def make_friends(client, a_headers, b_headers, b_name):
    assert client.post("/api/friends/requests", headers=a_headers, json={"username": b_name}).status_code == 201
    req = client.get("/api/friends", headers=b_headers).json()["incoming"][0]
    assert client.post(f"/api/friends/requests/{req['request_id']}/accept", headers=b_headers).status_code == 200


def play(client, headers, db_session, session_id, correct=True):
    while True:
        q = client.get(f"/api/game/{session_id}/question", headers=headers).json()
        if q["finished"]:
            return q["summary"]
        qid = q["question"]["id"]
        option = _correct_option_id(db_session, qid) if correct else _wrong_option_id(db_session, qid)
        r = client.post(f"/api/game/{session_id}/answer", headers=headers, json={"option_id": option}).json()
        if r["finished"]:
            return r["summary"]


def test_friend_request_flow(client, auth):
    bob = register(client, "bob")
    assert client.get("/api/notifications", headers=bob).json()["friend_requests"] == 0
    make_friends(client, auth, bob, "bob")
    mine = client.get("/api/friends", headers=auth).json()
    assert [f["username"] for f in mine["friends"]] == ["bob"]
    assert client.post("/api/friends/requests", headers=auth, json={"username": "bob"}).status_code == 409
    assert client.delete("/api/friends/bob", headers=auth).status_code == 200
    assert client.get("/api/friends", headers=auth).json()["friends"] == []


def test_mutual_request_auto_accepts(client, auth):
    cat = register(client, "cat")
    client.post("/api/friends/requests", headers=auth, json={"username": "cat"})
    r = client.post("/api/friends/requests", headers=cat, json={"username": "jothy"})
    assert r.json()["status"] == "accepted"


def test_cannot_friend_self_guest_or_unknown(client, auth):
    assert client.post("/api/friends/requests", headers=auth, json={"username": "jothy"}).status_code == 400
    assert client.post("/api/friends/requests", headers=auth, json={"username": "ghost"}).status_code == 404
    guest = {"Authorization": "Bearer " + client.post("/api/auth/guest").json()["access_token"]}
    assert client.post("/api/friends/requests", headers=guest, json={"username": "jothy"}).status_code == 403


def test_search_shows_relationship(client, auth):
    register(client, "dora")
    results = client.get("/api/friends/search?q=do", headers=auth).json()
    assert results[0]["username"] == "dora" and results[0]["relationship"] is None
    client.post("/api/friends/requests", headers=auth, json={"username": "dora"})
    assert client.get("/api/friends/search?q=do", headers=auth).json()[0]["relationship"] == "outgoing"


def test_friends_can_see_private_profiles(client, auth):
    eve = register(client, "eve")
    client.patch("/api/profile/me", headers=eve, json={"public_profile": False})
    assert client.get("/api/players/eve", headers=auth).status_code == 403
    make_friends(client, auth, eve, "eve")
    assert client.get("/api/players/eve", headers=auth).status_code == 200


def test_challenge_same_questions_and_winner(client, auth, db_session):
    finn = register(client, "finn")
    # only friends can be challenged
    assert client.post("/api/challenges", headers=auth, json={"username": "finn"}).status_code == 403
    make_friends(client, auth, finn, "finn")

    r = client.post("/api/challenges", headers=auth, json={"username": "finn"})
    assert r.status_code == 201
    challenge_id, my_session = r.json()["challenge_id"], r.json()["session_id"]
    first_q = client.get(f"/api/game/{my_session}/question", headers=auth).json()["question"]["id"]
    summary = play(client, auth, db_session, my_session, correct=True)
    assert summary["challenge"]["status"] == "pending"

    assert client.get("/api/notifications", headers=finn).json()["challenges"] == 1
    to_play = client.get("/api/challenges", headers=finn).json()["to_play"]
    assert to_play[0]["id"] == challenge_id
    their_session = client.post(f"/api/challenges/{challenge_id}/accept", headers=finn).json()["session_id"]
    assert client.get(f"/api/game/{their_session}/question", headers=finn).json()["question"]["id"] == first_q
    summary = play(client, finn, db_session, their_session, correct=False)
    assert summary["challenge"]["status"] == "completed"
    assert summary["challenge"]["result"] == "lost"

    finished = client.get("/api/challenges", headers=auth).json()["finished"][0]
    assert finished["result"] == "won" and finished["my_score"] > 0
    codes = [a["code"] for a in client.get("/api/achievements", headers=auth).json() if a["unlocked"]]
    assert "rival" in codes
    # cannot be played twice
    assert client.post(f"/api/challenges/{challenge_id}/accept", headers=finn).status_code == 409


def test_quitting_a_challenge_still_records_score(client, auth, db_session):
    gus = register(client, "gus")
    make_friends(client, auth, gus, "gus")
    r = client.post("/api/challenges", headers=auth, json={"username": "gus"}).json()
    client.get(f"/api/game/{r['session_id']}/question", headers=auth)
    assert client.post(f"/api/game/{r['session_id']}/quit", headers=auth).json()["status"] == "failed"
    waiting = client.get("/api/challenges", headers=auth).json()["waiting"][0]
    assert waiting["my_score"] == 0


def test_friends_leaderboard(client, auth):
    hal = register(client, "hal")
    make_friends(client, auth, hal, "hal")
    names = [e["username"] for e in client.get("/api/leaderboard?mode=friends", headers=auth).json()["entries"]]
    assert set(names) == {"jothy", "hal"}
