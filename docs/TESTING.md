# Testing

## Automated backend tests (pytest)
Run from `backend/` with the virtual environment active:
```powershell
pytest -v
```
Tests use an in-memory SQLite database and a fake Banana API, so they never change your real
data and work offline. **45 tests**, all passing. The original 20:

| File | Test | Checks |
|---|---|---|
| `test_auth.py` | register returns token and profile | 201, JWT returned, no password in response |
| | weak password rejected | Pydantic validation → 422 |
| | duplicate username rejected | case-insensitive uniqueness → 409 |
| | login with username and email | both work |
| | wrong password and rate limit | 401 ×5 then 429 |
| | protected route requires token | missing/invalid JWT → 401 |
| | logout revokes token | old token → 401 after logout |
| | guest can upgrade and keep progress | guest → account, old token revoked |
| `test_game.py` | question never reveals answer | no `is_correct` / `solution` in JSON |
| | locked level cannot be started | 403 |
| | perfect level → 3 stars, unlocks next, achievements | progression + server events |
| | wrong answers lose lives and end game | lives 2→1→0, status `failed` |
| | answer must belong to question | 400 |
| | cannot play someone else's game | 404 (authorisation) |
| | 50:50 removes two wrong options | correct option kept |
| | Banana mode uses API puzzle and hint | image URL, hint, +bananas |
| | timer is enforced on server | late answer = timeout |
| | Banana API fallback when offline | fallback puzzle 0-9 |
| | scoring rules | streak/speed/star maths |
| | leaderboard and shop | ranking, buy once, 409 on repeat |

Added with the new features (25 more):

| File | Checks |
|---|---|
| `test_password_reset.py` (6) | question returned, unknown users still get a question, reset ignores case/spaces and revokes old tokens, wrong answers rate-limited (429), change password, update security question |
| `test_privacy.py` (7) | hidden from leaderboard, private profile (403), export contains data but no hashes, delete needs DELETE + password, guest delete, inactive guests removed, theme/volume validation |
| `test_friends.py` (8) | request → accept → remove, mutual request auto-accepts, cannot add self/unknown/guest, search shows relationship, friends see private profiles, challenge uses the same questions and decides the winner + achievement, quitting still records score, friends leaderboard |
| `test_pause.py` (4) | question hidden and answers blocked while paused, pause time not counted, max 2 pauses, onboarding flag |

## End-to-end check (done during development)
The full stack (React + FastAPI + PostgreSQL) was driven with a headless browser (Playwright):
guest play → dashboard → adventure level → wrong answers → results; register → Banana Puzzle
mode with hint and event log → Time Attack. No console errors.
Later: registration with security question, theme switching, forgot-password reset, two players
becoming friends and playing a challenge, the tutorial, pause/resume and the phone layout (390 px).

## Manual test checklist
| # | Action | Expected |
|---|---|---|
| 1 | Open http://localhost:8000/api/health | `database: connected`, `banana_api: connected` |
| 2 | Play as guest | Dashboard with guest banner |
| 3 | Register with password `abc` | Error shown under the field |
| 4 | Register properly, log out, log in with email | Works |
| 5 | Wrong password 5 times | "Too many failed attempts" |
| 6 | Visit /dashboard while logged out | Redirected to /login |
| 7 | Play Jungle level 1 and answer all correctly | 3 stars, Level 2 unlocked, achievements toast |
| 8 | Let the timer run out | "Time's up!", life lost |
| 9 | Use Hint, 50:50, Skip | Hint text, 2 options removed, next question |
| 10 | Banana Puzzle mode | Puzzle image from the Banana API, number pad works |
| 11 | Disconnect from the internet, play Banana mode | "offline puzzle" badge, game continues |
| 12 | Time Attack | 90 s countdown, auto-advance, results at 0 |
| 13 | Buy an accessory, wear it | Bananas deducted, accessory on monkey |
| 14 | Leaderboard → click another player | Comparison window |
| 15 | Settings → event log on, play | Events listed live |
| 16 | Refresh the page mid-question | Same question, timer did not reset |
| 17 | Log out → Forgot password → answer question | New password works, old one does not |
| 18 | Settings → pick each theme | Colours, 3D trees and ground change |
| 19 | Settings → music on, move volume sliders | Music plays and volume changes live |
| 20 | Settings → Download my data | JSON file with your games and achievements |
| 21 | Two accounts: add friend, accept, challenge | Badge appears, same questions, winner shown |
| 22 | Press Esc during a question | Pause menu, question hidden, timer frozen |
| 23 | Switch to another browser tab mid-question | Game auto-pauses |
| 24 | Open on a phone-sized window | Bottom tab bar, nothing overflows |
