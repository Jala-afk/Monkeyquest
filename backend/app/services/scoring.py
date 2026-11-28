# Monkey Quest - scoring rules (pure functions, easy to unit test)
# Code written with help from Claude (Anthropic AI), referenced as required by the CIS046-3 brief.

DIFFICULTY_POINTS = {1: 100, 2: 120, 3: 150, 4: 180, 5: 220}
BANANA_PUZZLE_BONUS = 50
MAX_STREAK_BONUS = 150


def streak_bonus(streak: int) -> int:
    """From the 3rd correct answer in a row, each answer earns +25 more (capped)."""
    if streak < 3:
        return 0
    return min(25 * (streak - 2), MAX_STREAK_BONUS)


def speed_bonus(seconds_left: float, time_limit: int) -> int:
    """Up to +50 points for answering quickly. Untimed questions get a flat +25."""
    if time_limit <= 0:
        return 25
    ratio = max(0.0, min(1.0, seconds_left / time_limit))
    return int(50 * ratio)


def points_for_correct(difficulty: int, seconds_left: float, time_limit: int,
                       streak: int, is_banana: bool) -> int:
    base = DIFFICULTY_POINTS.get(difficulty, 100) + (BANANA_PUZZLE_BONUS if is_banana else 0)
    return base + speed_bonus(seconds_left, time_limit) + streak_bonus(streak)


def bananas_for_correct(streak: int, is_banana: bool) -> int:
    return 1 + (1 if streak >= 3 else 0) + (2 if is_banana else 0)


def xp_for_points(points: int) -> int:
    return points // 10


def stars_for(ratio: float, passed: bool) -> int:
    if not passed:
        return 0
    if ratio >= 0.999:
        return 3
    if ratio >= 0.8:
        return 2
    return 1
