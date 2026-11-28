# 🐒 Monkey Quest – Jungle Quiz Adventure

**CIS046-3 Software For Enterprise – Assignment 1** · Gnanajothy (Jothy)

A quiz adventure game where a monkey collects bananas by answering questions, solving live
picture puzzles from the **University of Bedfordshire Banana API**, and unlocking five worlds.

| Layer | Technology |
|---|---|
| Frontend | React 19 + Vite, Tailwind CSS 4, Framer Motion, Lucide icons, Three.js / React Three Fiber |
| Backend | Python FastAPI (REST), Pydantic validation, JWT auth (PyJWT), bcrypt |
| Database | PostgreSQL + SQLAlchemy 2 ORM + Alembic migrations |
| External | UoB Banana API – `https://marcconrad.com/uob/banana/api.php` |

## Features
- **5 worlds × 3 levels** (Jungle, River, Volcano, Treasure, Mystery) with stars and unlocking
- **5 game modes**: Adventure, Time Attack (90 s), Survival (3 lives, gets harder), Daily Challenge, Banana Puzzle
- **70 questions**: multiple choice, true/false and picture questions, plus Banana API image puzzles
- Timers, scoring, speed bonus, **streak bonus**, lives, **hint / 50:50 / skip** lifelines
- Bananas, XP, player levels, **14 achievements**, a **shop** of monkey accessories
- **Global leaderboard** (XP and per mode) with head-to-head player comparison
- Register / login / **Google Sign-In** / **guest mode** (upgrade to a full account keeps progress), logout revokes tokens and returns to the homepage
- **Forgot password** with a security question, change password, password strength meter
- **Privacy centre**: hide from leaderboards, private profile, download my data, delete my account, privacy policy
- **Friends & notifications**: search players, friend requests, friends leaderboard, **challenge a friend** on the same questions, and an interactive **notification panel** in the top bar
- **5 colour themes** (Jungle, Ocean, Volcano, Night, Candy) and **background music** + sound effects with volume sliders
- **Pause menu** (server-side clock stop), first-time **tutorial**, splash screen, page transitions, phone layout
- 3D jungle with an animated monkey, keyboard controls, live **event log**

## Quick start (Windows)
Needs: **Python 3.10+**, **Node.js 20.19+/22.12+**, **PostgreSQL** running locally.

1. Double-click **`setup.bat`** – enter your PostgreSQL password when asked. It installs everything,
   creates the `monkey_quest` database, builds the tables, loads the questions and runs the tests.
2. Double-click **`start.bat`** – opens the backend and frontend windows and the game at
   http://localhost:5173

Interactive API docs (Swagger): http://localhost:8000/docs

### Manual commands (if you prefer)
```powershell
# backend (first window)
cd backend
.\venv\Scripts\Activate.ps1
python scripts\create_db.py      # create database
alembic upgrade head             # create tables
python -m app.seed               # load questions
uvicorn app.main:app --reload    # http://localhost:8000
pytest -q                        # run tests

# frontend (second window)
cd frontend
npm install
npm run dev                      # http://localhost:5173
```

## Project structure
```
monkey-quest/
├── backend/
│   ├── app/
│   │   ├── main.py            FastAPI app, CORS, routers, /api/health
│   │   ├── config.py          settings from .env
│   │   ├── database.py        SQLAlchemy engine + sessions
│   │   ├── security.py        bcrypt, JWT, route protection, login rate-limit
│   │   ├── events.py          server-side publish/subscribe event dispatcher
│   │   ├── schemas.py         Pydantic request/response validation
│   │   ├── models/            users, content, game, social tables
│   │   ├── routers/           auth, profile, game, social, privacy, friends (REST endpoints)
│   │   ├── services/          quiz_engine, scoring, progression, achievements, friends,
│   │   │                      privacy, banana_api (external API client), event_handlers
│   │   └── seed/              worlds, questions, achievements, shop items
│   ├── alembic/               database migrations
│   ├── scripts/create_db.py
│   └── tests/                 pytest tests (auth + game)
├── frontend/
│   └── src/
│       ├── pages/             15 screens (Landing … Settings, Friends, Forgot password, Privacy)
│       ├── components/        AppShell, GameButton, EventLog, BananaBurst, …
│       ├── events/            eventBus.js, gameEvents.js, useGameEvent.js
│       ├── context/           AuthContext (JWT + current player)
│       ├── services/          api.js (axios + JWT), game.js
│       ├── audio/             Web Audio music + sound effects (event listener)
│       └── three/             JungleScene.jsx (3D monkey + jungle)
├── docs/                      architecture, four themes, testing, version control
├── setup.bat / setup.ps1      one-time setup
└── start.bat / start.ps1      start the game
```

## Updating an existing installation
After pulling new code, run **`setup.bat`** again. It keeps your `.env`, installs any new packages,
and `alembic upgrade head` adds the new tables/columns without losing data.

### Optional: enabling Google Sign-In
1. Create an **OAuth 2.0 Client ID** (Web application) in [Google Cloud Console](https://console.cloud.google.com/apis/credentials) and add `http://localhost:5173` under **Authorised JavaScript origins**.
2. Set `GOOGLE_CLIENT_ID=<your-client-id>` in `backend/.env` and `VITE_GOOGLE_CLIENT_ID=<your-client-id>` in `frontend/.env`.
3. Restart the backend and frontend servers.

## Documentation
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) – distributed architecture, diagrams, database, API
- [`docs/FOUR_THEMES.md`](docs/FOUR_THEMES.md) – version control, event-driven programming, interoperability, virtual identity – with file references and a video plan
- [`docs/TESTING.md`](docs/TESTING.md) – automated tests and manual test checklist
- [`docs/VERSION_CONTROL.md`](docs/VERSION_CONTROL.md) – Git/GitHub workflow for this project

## References
- Banana API – Marc Conrad, University of Bedfordshire: https://marcconrad.com/uob/banana/doc.php
- React, Vite, Tailwind CSS, Framer Motion, Lucide, Three.js, React Three Fiber/Drei (MIT)
- FastAPI, SQLAlchemy, Alembic, Pydantic, PyJWT, bcrypt, httpx, pytest
- **AI assistance:** parts of this code were generated with Claude (Anthropic). Each file that
  contains AI-assisted code says so in a header comment, as required by the assignment brief.
