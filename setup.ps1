# Monkey Quest - one-time setup for Windows (run via setup.bat)
# Creates backend\.env, installs Python + Node packages, creates the PostgreSQL database,
# runs the migrations, loads the questions and runs the tests.
# Script written with help from Claude (Anthropic AI), referenced as required by the CIS046-3 brief.

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $root

function Step($message) { Write-Host "`n==> $message" -ForegroundColor Yellow }
function Ok($message) { Write-Host "    $message" -ForegroundColor Green }
function Fail($message) {
    Write-Host "`nSETUP STOPPED: $message" -ForegroundColor Red
    Read-Host "Press Enter to close"
    exit 1
}

Write-Host "=====================================" -ForegroundColor Green
Write-Host "   Monkey Quest - setup" -ForegroundColor Green
Write-Host "=====================================" -ForegroundColor Green

# ---------------------------------------------------------------- 1. tools
Step "Checking Python, Node.js and npm"
foreach ($cmd in @("python", "node", "npm")) {
    if (-not (Get-Command $cmd -ErrorAction SilentlyContinue)) {
        Fail "'$cmd' was not found. Install it, reopen this window and run setup again."
    }
}
python -c "import sys; sys.exit(0 if sys.version_info >= (3, 10) else 1)"
if ($LASTEXITCODE -ne 0) { Fail "Python 3.10 or newer is needed. You have: $(python --version)" }
node -e "const [a,b]=process.versions.node.split('.').map(Number); process.exit(a>22||(a===22&&b>=12)||(a===20&&b>=19)?0:1)"
if ($LASTEXITCODE -ne 0) { Fail "Node.js 20.19+ or 22.12+ is needed. You have: $(node --version). Get the LTS from nodejs.org" }
Ok "$(python --version) / Node $(node --version)"

# ---------------------------------------------------------------- 2. backend\.env
$envFile = Join-Path $root "backend\.env"
if (Test-Path $envFile) {
    Step "backend\.env already exists - keeping it (delete it and re-run setup to change the password)"
} else {
    Step "Creating backend\.env (your PostgreSQL login stays on this computer)"
    $pgUser = Read-Host "PostgreSQL username [postgres]"
    if ([string]::IsNullOrWhiteSpace($pgUser)) { $pgUser = "postgres" }
    $secure = Read-Host "PostgreSQL password for '$pgUser'" -AsSecureString
    $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
    $plain = [Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr)
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
    $pgPort = Read-Host "PostgreSQL port [5432]"
    if ([string]::IsNullOrWhiteSpace($pgPort)) { $pgPort = "5432" }

    $encUser = [uri]::EscapeDataString($pgUser)
    $encPass = [uri]::EscapeDataString($plain)
    $bytes = New-Object byte[] 32
    [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
    $secret = -join ($bytes | ForEach-Object { $_.ToString("x2") })

    $lines = @(
        "DATABASE_URL=postgresql+psycopg2://${encUser}:${encPass}@localhost:${pgPort}/monkey_quest",
        "JWT_SECRET=$secret",
        "JWT_ALGORITHM=HS256",
        "ACCESS_TOKEN_EXPIRE_MINUTES=120",
        "FRONTEND_ORIGIN=http://localhost:5173",
        "BANANA_API_URL=https://marcconrad.com/uob/banana/api.php",
        "BANANA_API_TIMEOUT=6",
        "GOOGLE_CLIENT_ID="
    )
    Set-Content -Path $envFile -Value $lines -Encoding ASCII
    $plain = $null
    Ok "Saved backend\.env (it is listed in .gitignore, so it never goes to GitHub)"
}

# ---------------------------------------------------------------- 3. Python packages
$venvPython = Join-Path $root "backend\venv\Scripts\python.exe"
if (-not (Test-Path $venvPython)) {
    Step "Creating Python virtual environment (backend\venv)"
    python -m venv (Join-Path $root "backend\venv")
    if ($LASTEXITCODE -ne 0) { Fail "Could not create the virtual environment." }
}
Step "Installing Python packages (this can take a few minutes)"
& $venvPython -m pip install --upgrade pip --quiet
& $venvPython -m pip install -r (Join-Path $root "backend\requirements.txt")
if ($LASTEXITCODE -ne 0) { Fail "pip install failed - check your internet connection." }
Ok "Python packages installed"

# ---------------------------------------------------------------- 4. database
Push-Location (Join-Path $root "backend")
try {
    Step "Creating the PostgreSQL database"
    & $venvPython scripts\create_db.py
    if ($LASTEXITCODE -ne 0) {
        Fail "Could not connect to PostgreSQL. Make sure it is running. If the password was wrong, delete backend\.env and run setup again."
    }
    Step "Creating tables with Alembic migrations"
    & $venvPython -m alembic upgrade head
    if ($LASTEXITCODE -ne 0) { Fail "Database migration failed." }
    Step "Loading worlds, levels, questions, achievements and shop items"
    & $venvPython -m app.seed
    if ($LASTEXITCODE -ne 0) { Fail "Seeding the database failed." }
    Step "Running backend tests"
    & $venvPython -m pytest -q
    if ($LASTEXITCODE -ne 0) { Write-Host "    Some tests failed - the game may still work, but check the output above." -ForegroundColor Red }
} finally {
    Pop-Location
}

# ---------------------------------------------------------------- 5. frontend
$frontendEnv = Join-Path $root "frontend\.env"
if (-not (Test-Path $frontendEnv)) {
    Copy-Item (Join-Path $root "frontend\.env.example") $frontendEnv
}
Push-Location (Join-Path $root "frontend")
try {
    Step "Installing frontend packages with npm (this can take a few minutes)"
    npm install
    if ($LASTEXITCODE -ne 0) { Fail "npm install failed - check your internet connection." }
} finally {
    Pop-Location
}

# ---------------------------------------------------------------- 6. git
if ((Get-Command git -ErrorAction SilentlyContinue) -and -not (Test-Path (Join-Path $root ".git"))) {
    Step "Initialising a Git repository (see docs\VERSION_CONTROL.md for your first commit)"
    git init -b main | Out-Null
    Ok "Git repository created"
}

Write-Host "`n=====================================" -ForegroundColor Green
Write-Host "   Setup complete!" -ForegroundColor Green
Write-Host "   Double-click start.bat to play." -ForegroundColor Green
Write-Host "=====================================" -ForegroundColor Green
Read-Host "Press Enter to close"
