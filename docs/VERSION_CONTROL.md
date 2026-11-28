# Version Control Workflow (Git + GitHub)

## 1. First commit
`setup.bat` already ran `git init`. Open PowerShell in the `monkey-quest` folder:
```powershell
git config --global user.name "Your Name"          # once per computer
git config --global user.email "you@example.com"
git status                                         # .env, venv and node_modules must NOT appear
git add .
git commit -m "feat: initial Monkey Quest project (React + FastAPI + PostgreSQL)"
```

## 2. Push to GitHub
1. Create an empty repository on github.com called `monkey-quest` (no README).
2. Then:
```powershell
git remote add origin https://github.com/<your-username>/monkey-quest.git
git push -u origin main
```

## 3. Branching model
```
main      ●───────────────●────────────●      (always working, demo-ready)
           \             / \          /
develop     ●──●──●──●──●   ●──●──●──●
                \    /         \   /
feature/xyz      ●──●           ●─●
```
- `main` – stable versions only (tag releases, e.g. `v1.0-week8-demo`)
- `develop` – integration branch
- `feature/<name>` – one branch per feature or fix

```powershell
git checkout -b develop
git checkout -b feature/new-questions      # start a feature
# ...edit files...
git add backend/app/seed/content.py
git commit -m "feat(content): add 5 new Mystery World questions"
git checkout develop
git merge --no-ff feature/new-questions    # keeps the branch visible in history
git push origin develop
```

## 4. Commit message style (Conventional Commits)
`type(scope): short description`
- `feat` new feature · `fix` bug fix · `docs` documentation · `test` tests · `refactor` · `chore`
- Examples: `fix(quiz): stop timer after answering` · `test(auth): add logout revocation test`

## 5. Database changes = migrations
When you change a model in `backend/app/models/`:
```powershell
cd backend
alembic revision --autogenerate -m "add hint_count to sessions"
alembic upgrade head
git add alembic/versions app/models
git commit -m "feat(db): add hint_count column"
```
Teammates (or your other computer) run `alembic upgrade head` to get the same schema.

## 6. Useful commands for the video
```powershell
git log --oneline --graph --all     # visual history with branches
git diff                            # what changed since last commit
git blame frontend/src/pages/Quiz.jsx
git tag v1.0 && git push --tags
```
