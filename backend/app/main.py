# Monkey Quest - FastAPI entry point
#
# Distributed architecture:
#   React (browser) --HTTP/JSON--> FastAPI (this app) --SQL--> PostgreSQL
#                                        |
#                                        +--HTTP/JSON--> UoB Banana API
#
# Code written with help from Claude (Anthropic AI), referenced as required by the CIS046-3 brief.
# External service: Banana API by Marc Conrad, University of Bedfordshire
#   https://marcconrad.com/uob/banana/

import logging
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.orm import Session

import app.services.event_handlers  # noqa: F401  (registers the event handlers)
from app.config import settings
from app.database import SessionLocal, get_db
from app.routers import auth, friends, game, privacy, profile, social
from app.services import banana_api
from app.services.privacy import remove_inactive_guests

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
logger = logging.getLogger("monkeyquest")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """On start-up: delete guest accounts unused for 30 days (data minimisation)."""
    try:
        with SessionLocal() as db:
            removed = remove_inactive_guests(db)
            if removed:
                logger.info("Removed %s inactive guest accounts", removed)
    except Exception as error:  # noqa: BLE001 - never block start-up on housekeeping
        logger.warning("Guest clean-up skipped: %s", error)
    yield


app = FastAPI(
    lifespan=lifespan,
    title="Monkey Quest API",
    version="1.0.0",
    description="REST API for the Monkey Quest quiz adventure (CIS046-3).",
)

# CORS: only our React frontend may call this API from a browser.
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_origin],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "PUT", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)

app.include_router(auth.router)
app.include_router(profile.router)
app.include_router(game.router)
app.include_router(social.router)
app.include_router(privacy.router)
app.include_router(friends.router)


@app.get("/api/health", tags=["system"])
def health_check(db: Session = Depends(get_db)):
    """Checks every part of the distributed system: API, database and Banana API."""
    try:
        db.execute(text("SELECT 1"))
        database_status = "connected"
    except Exception:
        database_status = "error"
    return {"status": "ok", "database": database_status, "banana_api": banana_api.check_status()}
