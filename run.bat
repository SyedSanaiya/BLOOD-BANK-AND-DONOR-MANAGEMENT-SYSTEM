@echo off
REM LifeFlow launcher (Windows)
cd /d "%~dp0"

if not exist ".venv" (
  echo Creating virtual environment...
  python -m venv .venv
)

call .venv\Scripts\activate.bat
pip install --quiet -r backend\requirements.txt

echo.
echo Starting LifeFlow on http://localhost:8000
start "" "http://localhost:8000"
python backend\app.py
pause
