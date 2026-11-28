# Monkey Quest - starts the backend and frontend in two windows and opens the game
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$backend = Join-Path $root "backend"
$frontend = Join-Path $root "frontend"

if (-not (Test-Path (Join-Path $backend "venv\Scripts\python.exe"))) {
    Write-Host "Please run setup.bat first." -ForegroundColor Red
    Read-Host "Press Enter to close"
    exit 1
}

Start-Process powershell -ArgumentList "-NoExit", "-Command", "`$host.UI.RawUI.WindowTitle='Monkey Quest - FastAPI backend'; Set-Location '$backend'; .\venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "`$host.UI.RawUI.WindowTitle='Monkey Quest - React frontend'; Set-Location '$frontend'; npm run dev"

Write-Host "Starting Monkey Quest... the game will open in your browser." -ForegroundColor Green
Write-Host "Backend API docs: http://localhost:8000/docs"
Start-Sleep -Seconds 7
Start-Process "http://localhost:5173"
