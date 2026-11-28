# The Four Themes in Monkey Quest

Where each assignment theme lives in the code, what to show, and points to reflect on.
These are **talking points, not a script** – the brief requires the video to be in your own
voice and to show your own understanding, so explain them in your own words.

---

## 1. Version Control

**In this project**
- Git repository with a `.gitignore` that keeps secrets (`.env`), `venv/` and `node_modules/` out of history
- **Alembic migrations** (`backend/alembic/versions/`) are version control *for the database schema*
- Feature-branch workflow described in [`VERSION_CONTROL.md`](VERSION_CONTROL.md)

**Show in the video:** `git log --oneline --graph`, a feature branch and its merge, the GitHub repo, the `.gitignore`, an Alembic migration file.

**Reflect on:**
- Distributed (Git) vs centralised (SVN) version control – every clone has the full history
- Why secrets must never be committed (and that deleting them later does not remove them from history)
- Code versioning (Git) vs schema versioning (Alembic) – both are needed so code and database stay in step
- How branches let frontend and backend features be developed independently

---

## 2. Event-Driven Programming

**Client side** – `frontend/src/events/`
| File | What it shows |
|---|---|
| `eventBus.js` | Publish/subscribe (observer pattern): `on`, `off`, `emit`, history |
| `gameEvents.js` | Event names as constants (`ANSWER_SUBMITTED`, `LEVEL_COMPLETED`, …) |
| `useGameEvent.js` | React hook subscribing/unsubscribing with the component lifecycle |
| `pages/Quiz.jsx` | Event *sources*: clicks, key presses (1-4, T/F, H, X, S, Enter), `setInterval` timer → `TIMER_TICK` / `TIME_UP` |
| `audio/soundManager.js`, `components/ReactiveMonkey.jsx`, `BananaBurst.jsx`, `AchievementToasts.jsx`, `EventLog.jsx` | Independent *listeners* reacting to the same events |

**Server side** – `backend/app/events.py` + `services/event_handlers.py`
- The quiz engine publishes `GAME_FINISHED`; three separate handlers update level progress, record the leaderboard score and unlock achievements. The engine does not know they exist.

**New event sources added later:** the pause key (Esc), the browser `visibilitychange` event (switching tab auto-pauses), a 30-second timer that polls for friend notifications, and custom browser events (`mq:toast`, `mq:notifications`). The music manager listens to the same bus, and the server publishes `GAME_PAUSED` / `GAME_RESUMED`; a `GAME_FINISHED` handler now also decides the winner of friend challenges.

**Show in the video:** turn on *Settings → Show event log*, play a question and watch `QUESTION_STARTED → TIMER_TICK → ANSWER_SELECTED → ANSWER_SUBMITTED → ANSWER_CORRECT → REWARD_COLLECTED` appear while the sound plays and the monkey jumps.

**Reflect on:**
- Loose coupling: adding a new reaction (e.g. a confetti effect) needs no change to the quiz code
- The browser itself is event-driven (DOM events, the JavaScript event loop); React state changes trigger re-renders
- Trade-offs: event flows are harder to trace and debug than direct calls (hence the event log)
- Synchronous in-process events vs message queues (Kafka/RabbitMQ) in large enterprise systems

---

## 3. Interoperability

**In this project** – four systems in three languages exchange data through open standards:
| Link | File | Standard |
|---|---|---|
| React → FastAPI | `frontend/src/services/api.js` | HTTP REST, JSON, Bearer token header |
| FastAPI → PostgreSQL | `backend/app/database.py`, `models/` | SQL via SQLAlchemy ORM + psycopg2 driver |
| FastAPI → Banana API | `backend/app/services/banana_api.py` | HTTP GET, JSON parsing, timeout, validation |
| Contract | `backend/app/schemas.py`, `/docs` | Pydantic models → automatic OpenAPI specification |

**Show in the video:** `/docs` (Swagger) trying an endpoint; the browser Network tab showing a JSON request/response; `banana_api.py` and what happens when the API is offline (fallback puzzle – "offline puzzle" badge); `/api/health`.

**Reflect on:**
- JavaScript and Python never share code – they agree on JSON and HTTP, which is what makes them interoperable
- HTTP methods and status codes used meaningfully (`POST` creates, `401` not logged in, `403` locked level, `409` conflict, `422` validation)
- CORS as a browser security rule that affects interoperability
- Graceful degradation when an external dependency fails; you don't control third-party APIs
- The ORM as an abstraction layer: tests run on SQLite and production on PostgreSQL with the same code

---

## 4. Virtual Identity

**In this project**
| Concept | Where |
|---|---|
| Registration with validation | `routers/auth.py` `register`, `schemas.py` `RegisterRequest`, `pages/Register.jsx` |
| Password hashing (bcrypt + salt) | `security.py` `hash_password` / `verify_password` |
| Authentication → JWT | `security.py` `create_access_token`, `routers/auth.py` `login` |
| Protected API routes | `security.py` `get_current_user` (FastAPI dependency) |
| Protected pages | `components/ProtectedRoute.jsx` |
| Token storage + automatic header | `services/api.js` interceptors, `context/AuthContext.jsx` |
| Logout / revocation | `token_version` in the JWT; `/api/auth/logout` increments it |
| Guest identity → permanent identity | `/api/auth/guest`, `/api/auth/upgrade` |
| Public vs private identity | `/api/players/{username}` returns no e-mail |
| Brute-force protection | `LoginRateLimiter` in `security.py` |
| Account recovery | `/api/auth/forgot-password` + `/reset-password`, `pages/ForgotPassword.jsx` |
| Change password / question | `components/SecuritySettings.jsx` |
| Privacy controls & rights | `routers/privacy.py`, `services/privacy.py`, `components/PrivacySettings.jsx`, `pages/PrivacyPolicy.jsx` |
| Social identity | friends and challenges: `services/friends.py`, `pages/Friends.jsx` |

**Show in the video:** register, then decode the token at jwt.io (header, payload with `sub`, `exp`, `ver`; signature); the `password_hash` column in pgAdmin (bcrypt `$2b$…`); calling `/api/profile/me` without a token → 401; logout then reuse the old token → 401.

**Reflect on:**
- Identification (who you claim to be) vs authentication (proving it) vs authorisation (what you may do – e.g. only your own game sessions)
- Stateless JWTs scale well but are hard to revoke – solved here with `token_version`
- `localStorage` vs HttpOnly cookies (XSS vs CSRF trade-off)
- Guest identities: low friction for new players, but data is not tied to a real person until upgrade
- Personal data (GDPR): only the data needed is stored; the email is never shown publicly; players can export and erase their data; guest data expires after 30 days
- Account recovery trade-off: security questions vs e-mail reset links vs authenticator apps
- Social identity: friends can see private profiles – identity is relational, not just a login

---

## Suggested 10-minute video outline
| Time | Content |
|---|---|
| 0:00–1:30 | Demo: guest play, register, a level with a Banana puzzle, results, leaderboard |
| 1:30–2:15 | Architecture diagram (React ⇄ FastAPI ⇄ PostgreSQL + Banana API) |
| 2:15–4:00 | Interoperability – `api.js`, `/docs`, `banana_api.py`, fallback |
| 4:00–5:45 | Event-driven – event bus, quiz events, event log live, server events |
| 5:45–7:45 | Virtual identity – bcrypt, JWT at jwt.io, protected routes, logout |
| 7:45–9:15 | Version control – Git history/branches, `.gitignore`, Alembic |
| 9:15–10:00 | Critical reflection – limitations and what you would do differently |
