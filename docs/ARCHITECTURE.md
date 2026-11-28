# Monkey Quest – Software Architecture

## 1. Distributed architecture

Monkey Quest is split into **four independent parts** that only talk to each other over
well-defined interfaces. Each could run on a different machine.

```mermaid
flowchart LR
    subgraph Browser["🖥️ Browser (client)"]
        UI["React UI<br/>pages + components"]
        BUS["Event bus<br/>(publish/subscribe)"]
        AX["api.js<br/>axios + JWT"]
        UI <--> BUS
        UI --> AX
    end

    subgraph Server["🐍 FastAPI server (Python)"]
        R["Routers<br/>auth · profile · game · social · privacy · friends"]
        S["Services<br/>quiz_engine · scoring · achievements"]
        EV["Server events<br/>GAME_FINISHED → handlers"]
        BC["banana_api.py<br/>HTTP client + fallback"]
        R --> S --> EV
        S --> BC
    end

    DB[("🐘 PostgreSQL<br/>16 tables")]
    BAN["🍌 UoB Banana API<br/>marcconrad.com"]

    AX -- "HTTP + JSON<br/>Authorization: Bearer JWT" --> R
    S -- "SQLAlchemy ORM (SQL)" --> DB
    BC -- "HTTP GET → JSON" --> BAN
```

| Part | Responsibility | Talks to | Protocol / format |
|---|---|---|---|
| React frontend | Presentation, user events, animations | FastAPI | HTTPS-ready REST, JSON |
| FastAPI backend | Business rules, validation, security, scoring | PostgreSQL, Banana API | SQL via ORM; HTTP/JSON |
| PostgreSQL | Persistent data, constraints | – | SQL |
| Banana API | Supplies puzzle image + solution | – | HTTP GET → JSON |

**Why the browser never calls the Banana API directly:** the API response contains the
*solution*. If the browser fetched it, a player could read the answer in DevTools. The backend
fetches it, stores the solution in `banana_puzzles`, and only sends the image URL.

## 2. Request flow – answering a question

```mermaid
sequenceDiagram
    participant P as Player
    participant R as React (Quiz.jsx)
    participant B as Event bus
    participant F as FastAPI
    participant D as PostgreSQL
    P->>R: clicks option / presses "2"
    R->>B: emit ANSWER_SELECTED
    R->>F: POST /api/game/7/answer {option_id: 31}  + JWT
    F->>F: verify JWT, check session owner, check timer
    F->>D: load question + correct option
    F->>D: save player_answers, update game_sessions
    F->>F: publish ANSWER_SUBMITTED (server event)
    F-->>R: 200 {correct, points, bananas, lives, explanation}
    R->>B: emit ANSWER_CORRECT / ANSWER_WRONG, REWARD_COLLECTED …
    B-->>R: sound, monkey animation, banana burst, event log react
```

## 3. Layers inside the backend

| Layer | Folder | Rule |
|---|---|---|
| Routers | `app/routers/` | Thin: parse request, call a service, return JSON |
| Schemas | `app/schemas.py` | Pydantic validates every request body (HTTP 422 if invalid) |
| Services | `app/services/` | All game rules (quiz engine, scoring, unlocking, achievements) |
| Events | `app/events.py`, `services/event_handlers.py` | Side-effects react to events, decoupled from the engine |
| Models | `app/models/` | SQLAlchemy tables and relationships |
| Migrations | `alembic/` | Versioned database schema changes |

## 4. Database design (PostgreSQL)

```mermaid
erDiagram
    users ||--|| player_profiles : has
    users ||--o{ game_sessions : plays
    users ||--o{ player_progress : tracks
    users ||--o{ player_achievements : earns
    users ||--o{ player_rewards : owns
    users ||--o{ leaderboard_scores : posts
    worlds ||--o{ levels : contains
    worlds ||--o{ questions : contains
    categories ||--o{ questions : groups
    questions ||--o{ answer_options : has
    levels ||--o{ game_sessions : "played in"
    levels ||--o{ player_progress : "progress for"
    daily_challenges ||--o{ game_sessions : "played as"
    game_sessions ||--o{ player_answers : records
    game_sessions ||--o{ banana_puzzles : fetches
    banana_puzzles ||--o{ player_answers : "answered by"
    achievements ||--o{ player_achievements : "unlocked as"
    rewards ||--o{ player_rewards : "bought as"
    users ||--o{ friendships : "requests / receives"
    users ||--o{ challenges : "challenges / is challenged"
    challenges ||--o{ game_sessions : "played in"
```

Integrity rules enforced by the database itself:
- Unique: `users.username`, `users.email`, `(user_id, level_id)` in progress, `(user_id, achievement_id)`, `(world_id, number)` in levels
- Check constraints: `bananas >= 0`, `xp >= 0`, `difficulty BETWEEN 1 AND 5`, `qtype IN (...)`
- Foreign keys with `ON DELETE CASCADE` so deleting a user removes their data
- Indexes on foreign keys, `(world_id, difficulty)`, `(mode, score)` for the leaderboard

## 5. REST API

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| GET | `/api/health` | – | Status of backend, database and Banana API |
| POST | `/api/auth/register` | – | Create account → JWT |
| POST | `/api/auth/login` | – | Username/email + password → JWT |
| POST | `/api/auth/guest` | – | Temporary guest identity → JWT |
| POST | `/api/auth/upgrade` | JWT | Guest → full account (keeps progress) |
| POST | `/api/auth/logout` | JWT | Revokes all tokens (token_version++) |
| GET | `/api/auth/me` | JWT | Current user + profile |
| GET/PATCH | `/api/profile/me` | JWT | View / edit profile |
| GET | `/api/dashboard` | JWT | Dashboard data |
| GET | `/api/players/{username}` | JWT | Public profile for comparison |
| GET | `/api/worlds` | JWT | Worlds + levels with lock state and stars |
| POST | `/api/game/start` | JWT | Start a game `{mode, level_id}` |
| GET | `/api/game/{id}/question` | JWT | Current question (starts its timer) |
| POST | `/api/game/{id}/answer` | JWT | `{option_id}` or `{number}` → result |
| POST | `/api/game/{id}/lifeline` | JWT | `{type: hint|fifty|skip}` |
| POST | `/api/game/{id}/quit` | JWT | Abandon game |
| GET | `/api/game/{id}/summary` | JWT | Results |
| GET | `/api/game/history` | JWT | Recent games |
| GET | `/api/leaderboard?mode=` | JWT | Top 20 (xp or a game mode) |
| GET | `/api/achievements` | JWT | All achievements with progress |
| GET | `/api/shop` · POST `/api/shop/{code}/buy` · POST `/api/shop/equip` | JWT | Accessory shop |
| GET | `/api/auth/security-questions` | – | Allowed security questions |
| POST | `/api/auth/forgot-password` | – | Get the account's security question |
| POST | `/api/auth/reset-password` | – | Answer + new password → JWT (rate-limited) |
| POST | `/api/auth/change-password` | JWT | Change password (revokes other sessions) |
| PUT | `/api/auth/security-question` | JWT | Set / change security question |
| POST | `/api/game/{id}/pause` | JWT | `{action: pause|resume}` – stops the server clock |
| GET | `/api/privacy/export` | JWT | Download all my data (JSON) |
| POST | `/api/privacy/delete-account` | JWT | Delete account + all data |
| GET | `/api/friends` · `/api/friends/search?q=` | JWT | Friends, requests, player search |
| POST/DELETE | `/api/friends/requests[/{id}[/accept]]` · DELETE `/api/friends/{username}` | JWT | Manage friends |
| GET/POST | `/api/challenges` · POST `/api/challenges/{id}/accept|decline` | JWT | Friend challenges |
| GET | `/api/notifications` | JWT | Counts for the top-bar badge |

Full interactive documentation is generated automatically by FastAPI at `/docs`.

## 6. Security design
- Passwords hashed with **bcrypt** (salted, slow) – never stored or returned in plain text
- **JWT** signed with HS256 using a 256-bit secret from `.env`; 2-hour expiry; `token_version` claim allows logout/revocation
- Every game endpoint checks the session **belongs to the logged-in user** (404 otherwise)
- **Answers, timers and scores are computed on the server** – the client never receives `is_correct` or puzzle solutions
- Re-requesting a question does **not** reset its timer; late answers count as timeouts
- **CORS** restricted to the frontend origin and the methods/headers actually used
- **Pydantic** validation on every input; same rules mirrored in the React forms for UX
- **Login rate limiting** (5 failures / 5 min) and identical error messages for wrong user or wrong password
- Secrets in `.env`, excluded from Git by `.gitignore`
- **Account recovery** by security question: answer stored as a bcrypt hash (normalised for case/spaces); unknown accounts still receive a question so usernames cannot be enumerated; 5 attempts per 15 minutes
- Password change / reset increments `token_version`, logging out every other device
- **Pause is enforced on the server** (clock stops, question hidden, max 2 per game) so it cannot be used to look up answers
- **Privacy by design**: leaderboard/profile visibility controls, data export, erasure, 30-day guest retention, no IP or tracking data stored

## 7. Known limitations (good for critical discussion)
- JWT stored in `localStorage` is readable by JavaScript if an XSS bug existed; an HttpOnly cookie would be safer but needs CSRF protection
- The login rate limiter is in memory, so it resets on restart and would not work across several servers (Redis would fix this)
- Server events are synchronous and in-process; at larger scale a message queue (RabbitMQ, Kafka) would decouple services further
- No HTTPS locally – in production a reverse proxy (e.g. Nginx) would terminate TLS
- Security questions are weaker than e-mail or authenticator-app recovery (answers can be guessed or found on social media); e-mail reset links would be the production choice
- Notifications use polling every 30 s; WebSockets would push them instantly
