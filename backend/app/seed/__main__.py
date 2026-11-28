# Monkey Quest - fills the database with worlds, levels, questions, achievements and shop items.
# Run from the backend folder:  python -m app.seed
# Safe to run more than once: existing rows are skipped / updated.
# Code written with help from Claude (Anthropic AI), referenced as required by the CIS046-3 brief.

from sqlalchemy import select

from app.database import SessionLocal
from app.models import Achievement, AnswerOption, Category, Level, Question, Reward, World
from app.seed.content import ACHIEVEMENTS, CATEGORIES, QUESTIONS, REWARDS, WORLDS


def seed(db) -> dict:
    counts = {"worlds": 0, "questions": 0, "achievements": 0, "rewards": 0}

    categories = {}
    for name, emoji in CATEGORIES:
        cat = db.scalar(select(Category).where(Category.name == name))
        if cat is None:
            cat = Category(name=name, emoji=emoji)
            db.add(cat)
            db.flush()
        categories[name] = cat

    for order, w in enumerate(WORLDS, start=1):
        world = db.scalar(select(World).where(World.slug == w["slug"]))
        if world is None:
            world = World(slug=w["slug"], name=w["name"], description=w["description"],
                          emoji=w["emoji"], theme_color=w["color"], sort_order=order,
                          difficulty=w["difficulty"])
            for number, level_name in enumerate(w["levels"], start=1):
                world.levels.append(Level(number=number, name=level_name, question_count=6,
                                          pass_percent=60, time_limit=w["time"]))
            db.add(world)
            db.flush()
            counts["worlds"] += 1

            for item in QUESTIONS[w["slug"]]:
                q = Question(world_id=world.id, category_id=categories[item["c"]].id,
                             qtype="multiple_choice" if item["t"] == "mc" else "true_false",
                             text=item["q"], image_emoji=item.get("e"), difficulty=item["d"],
                             hint=item["h"], explanation=item["x"])
                for i, answer in enumerate(item["a"]):
                    q.options.append(AnswerOption(text=answer, is_correct=(i == 0)))
                db.add(q)
                counts["questions"] += 1

    for code, name, desc, icon, metric, threshold, reward in ACHIEVEMENTS:
        a = db.scalar(select(Achievement).where(Achievement.code == code))
        if a is None:
            db.add(Achievement(code=code, name=name, description=desc, icon=icon,
                               metric=metric, threshold=threshold, reward_bananas=reward))
            counts["achievements"] += 1

    for code, name, emoji, cost in REWARDS:
        if db.scalar(select(Reward).where(Reward.code == code)) is None:
            db.add(Reward(code=code, name=name, emoji=emoji, cost=cost))
            counts["rewards"] += 1

    db.commit()
    return counts


if __name__ == "__main__":
    with SessionLocal() as session:
        result = seed(session)
    print(f"Seed complete: {result}")
