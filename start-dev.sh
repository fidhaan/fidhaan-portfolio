#!/usr/bin/env bash
# Runs Django (:8000) and Vite (:5173) together. Ctrl+C stops both.
set -e
cd "$(dirname "$0")"
(cd backend && . .venv/bin/activate && python manage.py runserver 8000) &
(cd frontend && npm run dev) &
trap 'kill 0' INT TERM
wait
