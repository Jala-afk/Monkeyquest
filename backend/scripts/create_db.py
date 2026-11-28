# Monkey Quest - creates the PostgreSQL database named in DATABASE_URL if it does not exist.
# Run from the backend folder:  python scripts/create_db.py
# Code written with help from Claude (Anthropic AI), referenced as required by the CIS046-3 brief.

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from sqlalchemy import create_engine, text  # noqa: E402
from sqlalchemy.engine import make_url  # noqa: E402

from app.config import settings  # noqa: E402


def main() -> int:
    url = make_url(settings.database_url)
    db_name = url.database
    # Connect to the default "postgres" database to be able to create a new one.
    admin_engine = create_engine(url.set(database="postgres"), isolation_level="AUTOCOMMIT")
    try:
        with admin_engine.connect() as conn:
            exists = conn.execute(text("SELECT 1 FROM pg_database WHERE datname = :n"),
                                  {"n": db_name}).scalar()
            if exists:
                print(f"Database '{db_name}' already exists.")
            else:
                conn.execute(text(f'CREATE DATABASE "{db_name}"'))
                print(f"Database '{db_name}' created.")
    except Exception as error:  # noqa: BLE001
        print(f"Could not connect to PostgreSQL: {error}")
        print("Check that PostgreSQL is running and the password in backend/.env is correct.")
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
