# Monkey Quest - server-side event dispatcher (EVENT-DRIVEN PROGRAMMING)
#
# A tiny publish/subscribe system. The quiz engine *publishes* events such as
# GAME_FINISHED, and independent *handlers* (progress, leaderboard, achievements)
# react to them. The engine does not need to know which handlers exist, which
# keeps the modules loosely coupled.
#
# Code written with help from Claude (Anthropic AI), referenced as required by the CIS046-3 brief.

import logging
from collections import defaultdict
from typing import Callable

logger = logging.getLogger("monkeyquest.events")


class GameEvent:
    QUESTION_STARTED = "QUESTION_STARTED"
    ANSWER_SUBMITTED = "ANSWER_SUBMITTED"
    LIFELINE_USED = "LIFELINE_USED"
    GAME_PAUSED = "GAME_PAUSED"
    GAME_RESUMED = "GAME_RESUMED"
    GAME_FINISHED = "GAME_FINISHED"
    LEVEL_COMPLETED = "LEVEL_COMPLETED"
    ACHIEVEMENT_UNLOCKED = "ACHIEVEMENT_UNLOCKED"
    REWARD_COLLECTED = "REWARD_COLLECTED"


_subscribers: dict[str, list[Callable]] = defaultdict(list)


def subscribe(event_name: str):
    """Decorator that registers a function as a handler for an event."""

    def decorator(handler: Callable):
        _subscribers[event_name].append(handler)
        return handler

    return decorator


def publish(event_name: str, **payload) -> None:
    """Calls every handler registered for this event, in registration order."""
    logger.info("event %s", event_name)
    for handler in _subscribers[event_name]:
        handler(**payload)
