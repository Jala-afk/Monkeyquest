# Monkey Quest - gameplay routes (thin layer over the quiz engine)
#   GET  /api/worlds                      world map with lock state and stars
#   POST /api/game/start                  start a game in any mode
#   GET  /api/game/{id}/question          current question (starts its timer)
#   POST /api/game/{id}/answer            submit an answer -> validated on the server
#   POST /api/game/{id}/lifeline          hint | fifty | skip
#   POST /api/game/{id}/pause             {action: pause|resume} - stops the server clock
#   POST /api/game/{id}/quit              abandon a game
#   GET  /api/game/{id}/summary           results screen data
#   GET  /api/game/history                recent games
# Code written with help from Claude (Anthropic AI), referenced as required by the CIS046-3 brief.

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import GameSession, User
from app.schemas import AnswerRequest, LifelineRequest, PauseRequest, StartGameRequest
from app.security import get_current_user
from app.services import quiz_engine
from app.services.progression import world_map
from app.services.quiz_engine import GameError

router = APIRouter(prefix="/api", tags=["game"])


def _run(fn, *args):
    """Turns engine GameErrors into proper HTTP error responses."""
    try:
        return fn(*args)
    except GameError as error:
        raise HTTPException(error.status_code, error.message)


@router.get("/worlds")
def worlds(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return world_map(db, user)


@router.post("/game/start", status_code=201)
def start_game(body: StartGameRequest, user: User = Depends(get_current_user),
               db: Session = Depends(get_db)):
    session = _run(quiz_engine.start_session, db, user, body.mode, body.level_id)
    return {"session_id": session.id, "mode": session.mode, "total": len(session.queue)}


@router.get("/game/{session_id}/question")
def get_question(session_id: int, user: User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    session = _run(quiz_engine.get_session_for_user, db, session_id, user)
    return _run(quiz_engine.current_question, db, session)


@router.post("/game/{session_id}/answer")
def answer(session_id: int, body: AnswerRequest, user: User = Depends(get_current_user),
           db: Session = Depends(get_db)):
    session = _run(quiz_engine.get_session_for_user, db, session_id, user)
    return _run(quiz_engine.submit_answer, db, session, body.option_id, body.number)


@router.post("/game/{session_id}/lifeline")
def lifeline(session_id: int, body: LifelineRequest, user: User = Depends(get_current_user),
             db: Session = Depends(get_db)):
    session = _run(quiz_engine.get_session_for_user, db, session_id, user)
    return _run(quiz_engine.use_lifeline, db, session, body.type)


@router.post("/game/{session_id}/pause")
def pause(session_id: int, body: PauseRequest, user: User = Depends(get_current_user),
          db: Session = Depends(get_db)):
    session = _run(quiz_engine.get_session_for_user, db, session_id, user)
    return _run(quiz_engine.pause_session, db, session, body.action)


@router.post("/game/{session_id}/quit")
def quit_game(session_id: int, user: User = Depends(get_current_user),
              db: Session = Depends(get_db)):
    session = _run(quiz_engine.get_session_for_user, db, session_id, user)
    return quiz_engine.quit_session(db, session)


@router.get("/game/{session_id}/summary")
def summary(session_id: int, user: User = Depends(get_current_user),
            db: Session = Depends(get_db)):
    session = _run(quiz_engine.get_session_for_user, db, session_id, user)
    return quiz_engine.build_summary(db, session)


@router.get("/game/history")
def history(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.scalars(
        select(GameSession).where(GameSession.user_id == user.id,
                                  GameSession.status.in_(["completed", "failed"]))
        .order_by(GameSession.id.desc()).limit(10)
    ).all()
    return [{"session_id": s.id, "mode": s.mode, "score": s.score, "status": s.status,
             "passed": s.passed, "stars": s.stars, "correct": s.correct_count,
             "total": len(s.queue), "ended_at": s.ended_at} for s in rows]
