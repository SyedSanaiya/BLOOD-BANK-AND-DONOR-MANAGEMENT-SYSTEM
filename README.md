# LifeFlow — Blood Bank & Donor Management
**Frontend (HTML/CSS/JS) + Python (Flask) backend + SQLite**

The original PHP backend has been completely removed and replaced by a
clean Flask backend. The frontend design, layout, and behavior are
unchanged — only the auth and form submissions now talk to Python instead
of PHP.

---

## Project structure

```
lifeflow/
├── backend/
│   ├── app.py              # Flask app — API + serves the frontend
│   └── requirements.txt    # Python dependencies
├── frontend/
│   ├── index.html          # Original LifeFlow site (auth wired to Python)
│   ├── app.js              # Original site logic
│   ├── welcome.html        # NEW — landing / welcome page
│   ├── login.html          # NEW — sign-in page
│   ├── register.html       # NEW — sign-up page
│   ├── admin.html          # NEW — admin console
│   └── css/
│       └── auth.css        # Shared styling for the new pages
├── database/
│   └── blood_bank.sqlite   # SQLite database (auto-migrated on start)
├── run.sh                  # macOS / Linux launcher
├── run.bat                 # Windows launcher
└── README.md
```

---

## Requirements
- Python 3.9 or newer
- pip (comes with Python)

Check:
```bash
python3 --version
pip --version
```

---

## Quick start

### macOS / Linux
```bash
cd lifeflow
chmod +x run.sh
./run.sh
```

### Windows
```bat
cd lifeflow
run.bat
```

### Or run manually (any OS)
```bash
cd lifeflow
python3 -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r backend/requirements.txt
python backend/app.py
```

Then open: **http://localhost:8000**

---

## Default accounts

| Role  | Email                | Password |
|-------|----------------------|----------|
| Admin | admin@lifeflow.in    | admin123 |

Donors create their own accounts via **Register**. Change the admin
password (or remove the seed) in `backend/app.py` for production.

---

## Pages

| URL                    | Purpose                                |
|------------------------|----------------------------------------|
| `/`  → `welcome.html`  | Landing / welcome page                 |
| `/login.html`          | Sign in                                |
| `/register.html`       | Become a donor                         |
| `/index.html`          | The full LifeFlow donor site           |
| `/admin.html`          | Admin console (stats + user mgmt)      |

---

## API

All endpoints return JSON of the shape `{ "ok": true, ... }` or
`{ "ok": false, "error": "message" }`.

| Method | Endpoint                  | Auth   | Purpose                      |
|--------|---------------------------|--------|------------------------------|
| POST   | `/api/register`           | —      | Create donor account         |
| POST   | `/api/login`              | —      | Sign in                      |
| POST   | `/api/logout`             | —      | Sign out                     |
| GET    | `/api/me`                 | —      | Current user (or null)       |
| GET    | `/api/inventory`          | —      | Blood inventory              |
| GET    | `/api/donors`             | —      | List donors                  |
| GET    | `/api/requests`           | —      | List blood requests          |
| POST   | `/api/requests`           | —      | Submit a new request         |
| GET    | `/api/admin/stats`        | admin  | Counts                       |
| GET    | `/api/admin/users`        | admin  | All users                    |
| DELETE | `/api/admin/users/<id>`   | admin  | Delete a user                |

---

## Database

SQLite file: `database/blood_bank.sqlite`. Schema is created and
migrated automatically on every server start (idempotent — safe to run
many times). Tables:

- `users` — name, email, password_hash, role, phone, blood_type, city, age
- `donors` — donor profiles linked to users
- `donations` — donation records
- `blood_inventory` — units per blood type
- `blood_requests` — submitted blood requests

Inspect with the `sqlite3` CLI:
```bash
sqlite3 database/blood_bank.sqlite ".tables"
sqlite3 database/blood_bank.sqlite "SELECT id, name, email, role FROM users;"
```

---

## How the frontend connects to the Python backend

1. Flask serves both the API (`/api/*`) and the static frontend from the
   same origin, so there are **no CORS issues** in normal use.
2. Auth uses an HTTP-only **session cookie** (`Lax` SameSite). The
   frontend always sends `credentials: 'include'` on `fetch` calls.
3. `index.html` calls `/api/me` on load to restore the signed-in user
   if a session exists.
4. The Login / Register modals call `/api/login` and `/api/register`.
5. Admin users are redirected to `/admin.html` after sign-in.

---

## Security notes
- Passwords are hashed with **Werkzeug** (`pbkdf2:sha256`).
- Session cookies are `HttpOnly` + `SameSite=Lax`.
- All API inputs are validated server-side (email format, password
  length, required fields, numeric coercion for age/units).
- Set a real `LIFEFLOW_SECRET` env var in production:
  ```bash
  export LIFEFLOW_SECRET="$(python3 -c 'import secrets;print(secrets.token_hex(32))')"
  ```

---

## Troubleshooting

**Port 8000 already in use** — edit the last line of `backend/app.py`:
```python
app.run(host="0.0.0.0", port=8080, debug=False)
```

**`ModuleNotFoundError: flask`** — activate the venv first, or run:
```bash
pip install -r backend/requirements.txt
```

**Want a fresh database** — delete `database/blood_bank.sqlite` and restart.
