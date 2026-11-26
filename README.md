# Northwind Studio: Portfolio Website with Admin Panel

React (Vite) frontend + Django REST Framework API + PostgreSQL.

## Features

- **Landing page**: hero, About, Services, Portfolio (category filter), Contact form; scroll/reveal animations, animated counters, parallax blobs, responsive down to mobile, respects `prefers-reduced-motion`.
- **Dynamic case studies**: every published project has its own page at `/work/<slug>` with cover, description, gallery, client, link.
- **Admin sign-in**: JWT auth (30 min access token, 1 day refresh with rotation + blacklist). Login is rate limited (10/min). Logout blacklists the refresh token. `/admin/*` routes are guarded in the UI **and** every write endpoint is staff-only on the server.
- **Admin panel** (`/admin`): create / edit / delete projects, publish / unpublish, cover and gallery image upload (5 MB, image types only), titles, summaries, descriptions, categories; manage categories; read contact-form messages.
- **No code edits needed**: all portfolio content lives in the database; a newly published project appears on the public site immediately.

## Project layout

```
backend/    Django project (config/) + app (portfolio/): models, serializers, views, tests, seed command
frontend/   Vite + React app (src/pages, src/admin, src/components)
start-dev.sh   runs both servers
```

## Run locally

Prerequisites: Python 3.11+, Node 20+, PostgreSQL 14+.

### 1. Database

```sql
CREATE USER portfolio WITH PASSWORD 'portfolio_pass' CREATEDB;
CREATE DATABASE portfolio_db OWNER portfolio;
```

### 2. Backend

```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env        # adjust DB settings / secret if needed
python manage.py migrate
python manage.py seed       # creates admin user + demo projects
python manage.py runserver 8000
```

### 3. Frontend

```bash
cd frontend
npm install
npm run dev                 # http://localhost:5173
```

The Vite dev server proxies `/api` and `/media` to Django, so no extra CORS or URL setup is needed locally.
Or run both with `./start-dev.sh` after the one-time setup above.

## Admin credentials (demo)

| | |
|---|---|
| URL | http://localhost:5173/login |
| Username | `admin` |
| Password | `Admin@12345` |

Change them via `ADMIN_USERNAME` / `ADMIN_PASSWORD` in `backend/.env` *before* running `seed`, or with `python manage.py changepassword admin`. Django's own admin is also available at `/django-admin/`.

## API summary

| Method | Endpoint | Access |
|---|---|---|
| POST | `/api/auth/login/` · `/refresh/` · `/logout/` | public |
| GET | `/api/auth/me/` | admin |
| GET | `/api/projects/` , `/api/projects/<slug>/` | public (published only) |
| GET | `/api/projects/?all=1` | admin (includes drafts) |
| POST/PATCH/DELETE | `/api/projects/`, `/api/projects/<slug>/` | admin |
| POST | `/api/projects/<slug>/toggle_publish/` | admin |
| POST/DELETE | `/api/projects/<slug>/gallery/`, `/gallery/<id>/` | admin |
| GET | `/api/categories/` | public |
| POST/DELETE | `/api/categories/` | admin |
| POST | `/api/contact/` | public (10/hour per IP) |
| GET | `/api/contact/` | admin |

## Tests

```bash
cd backend && python manage.py test     # 12 tests: permissions, drafts hidden, CRUD, publish, gallery, auth, logout
cd frontend && npm run build
```

## Design notes

- Draft projects are never returned to anonymous users, even with `?all=1`; admins can preview drafts at `/work/<slug>`.
- Image URLs are returned as relative `/media/...` paths so they work behind any host or reverse proxy.
- Tokens are kept in `localStorage` for simplicity; for a production deployment, consider httpOnly cookies, HTTPS, `DJANGO_DEBUG=0`, a strong `DJANGO_SECRET_KEY`, and a real media store.
- Deployment was out of scope for this task; the code reads all configuration from environment variables.
