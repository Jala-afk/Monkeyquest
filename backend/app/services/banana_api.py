# Monkey Quest - client for the external University of Bedfordshire Banana API (INTEROPERABILITY)
#
# External service: Banana API by Marc Conrad, University of Bedfordshire
#   Docs: https://marcconrad.com/uob/banana/doc.php
#   Endpoint returns JSON such as {"question": "<url of a puzzle image>", "solution": 7}
#
# The Python backend calls the API (not the browser), so the solution never reaches the
# player's device. If the API is down or returns bad data, a locally generated puzzle is
# used instead so the game keeps working (graceful degradation).
#
# Code written with help from Claude (Anthropic AI), referenced as required by the CIS046-3 brief.

import logging
import random
from dataclasses import dataclass

import httpx

from app.config import settings

logger = logging.getLogger("monkeyquest.banana")


@dataclass
class PuzzleData:
    solution: int
    source: str                      # "banana_api" or "fallback"
    image_url: str | None = None
    fallback_text: str | None = None


def _fallback_puzzle() -> PuzzleData:
    """Builds a simple missing-digit sum, same answer range (0-9) as the Banana API."""
    solution = random.randint(0, 9)
    a = random.randint(1, 9)
    if random.random() < 0.5:
        text = f"{a} + ? = {a + solution}"
    else:
        b = random.randint(1, 9)
        text = f"{b} × ? = {b * solution}"
    return PuzzleData(solution=solution, source="fallback", fallback_text=text)


def fetch_puzzle() -> PuzzleData:
    """HTTP GET -> parse JSON -> validate fields. Any failure falls back to a local puzzle."""
    try:
        response = httpx.get(settings.banana_api_url, timeout=settings.banana_api_timeout)
        response.raise_for_status()                 # HTTP 4xx/5xx -> error
        data = response.json()                      # invalid JSON -> ValueError
        image_url = str(data["question"])           # missing field -> KeyError
        solution = int(data["solution"])            # not a number -> ValueError
        if not image_url.startswith("http") or not 0 <= solution <= 99:
            raise ValueError("Unexpected Banana API data")
        return PuzzleData(solution=solution, source="banana_api", image_url=image_url)
    except (httpx.HTTPError, KeyError, TypeError, ValueError) as error:
        logger.warning("Banana API unavailable, using fallback puzzle: %s", error)
        return _fallback_puzzle()


def check_status() -> str:
    """Used by the /api/health endpoint."""
    try:
        response = httpx.get(settings.banana_api_url, timeout=settings.banana_api_timeout)
        response.raise_for_status()
        return "connected" if "question" in response.json() else "error"
    except (httpx.HTTPError, ValueError):
        return "error"
