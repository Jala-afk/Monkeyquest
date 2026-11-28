# Monkey Quest - world / level unlocking rules
# Code written with help from Claude (Anthropic AI), referenced as required by the CIS046-3 brief.

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.models import Level, PlayerProgress, User, World


def progress_by_level(db: Session, user: User) -> dict[int, PlayerProgress]:
    rows = db.scalars(select(PlayerProgress).where(PlayerProgress.user_id == user.id))
    return {row.level_id: row for row in rows}


def world_map(db: Session, user: User) -> list[dict]:
    """Every world with its levels, stars and locked/unlocked state for this player.

    Rules: the first world is open. Inside a world, level N opens when level N-1 is
    completed. The next world opens when every level of the previous world is completed.
    """
    worlds = db.scalars(
        select(World).options(selectinload(World.levels)).order_by(World.sort_order)
    ).all()
    progress = progress_by_level(db, user)

    result = []
    world_unlocked = True
    for world in worlds:
        levels = []
        previous_done = True
        for level in world.levels:
            p = progress.get(level.id)
            unlocked = world_unlocked and previous_done
            done = bool(p and p.completed)
            levels.append({
                "id": level.id,
                "number": level.number,
                "name": level.name,
                "question_count": level.question_count,
                "pass_percent": level.pass_percent,
                "time_limit": level.time_limit,
                "unlocked": unlocked,
                "completed": done,
                "stars": p.stars if p else 0,
                "best_score": p.best_score if p else 0,
            })
            previous_done = done
        all_done = all(l["completed"] for l in levels) and bool(levels)
        result.append({
            "id": world.id,
            "slug": world.slug,
            "name": world.name,
            "description": world.description,
            "emoji": world.emoji,
            "theme_color": world.theme_color,
            "difficulty": world.difficulty,
            "unlocked": world_unlocked,
            "completed": all_done,
            "stars": sum(l["stars"] for l in levels),
            "max_stars": 3 * len(levels),
            "levels": levels,
        })
        world_unlocked = world_unlocked and all_done
    return result


def is_level_unlocked(db: Session, user: User, level_id: int) -> bool:
    for world in world_map(db, user):
        for level in world["levels"]:
            if level["id"] == level_id:
                return level["unlocked"]
    return False


def next_level_to_play(db: Session, user: User) -> dict | None:
    """The 'Continue' button target: first unlocked level not yet completed."""
    last_unlocked = None
    for world in world_map(db, user):
        for level in world["levels"]:
            if level["unlocked"]:
                last_unlocked = {**level, "world_name": world["name"], "world_emoji": world["emoji"]}
                if not level["completed"]:
                    return last_unlocked
    return last_unlocked


def get_level(db: Session, level_id: int) -> Level | None:
    return db.get(Level, level_id)
