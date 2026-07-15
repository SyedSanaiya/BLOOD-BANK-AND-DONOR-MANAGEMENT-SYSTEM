#!/usr/bin/env bash
# LifeFlow launcher (macOS / Linux)
set -e
cd "$(dirname "$0")"

if [ ! -d ".venv" ]; then
  echo "Creating virtual environment…"
  python3 -m venv .venv
fi

source .venv/bin/activate
pip install --quiet -r backend/requirements.txt

echo "Starting LifeFlow on http://localhost:8000"
python backend/app.py
