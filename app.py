"""
LifeFlow — Python (Flask) Backend
Replaces the previous PHP backend. Serves the frontend AND a JSON API
backed by SQLite (database/blood_bank.sqlite).
"""
import os
import re
import sqlite3
from datetime import datetime
from functools import wraps

from flask import (
    Flask, request, jsonify, session, send_from_directory,
    redirect, url_for
)
from flask_cors import CORS
from werkzeug.security import generate_password_hash, check_password_hash

# ─────────────────────────────────────────────────────────
# Paths
# ─────────────────────────────────────────────────────────
BASE_DIR     = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
FRONTEND_DIR = os.path.join(BASE_DIR, "frontend")
DB_PATH      = os.path.join(BASE_DIR, "database", "blood_bank.sqlite")

os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)

# ─────────────────────────────────────────────────────────
# App
# ─────────────────────────────────────────────────────────
app = Flask(__name__, static_folder=None)
app.secret_key = os.environ.get("LIFEFLOW_SECRET", "change-me-in-production-please")
app.config.update(
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SAMESITE="Lax",
)
CORS(app, supports_credentials=True)

# ─────────────────────────────────────────────────────────
# Database
# ─────────────────────────────────────────────────────────
def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn

def init_db():
    """Create tables if missing and seed default inventory + admin."""
    conn = get_db()
    c = conn.cursor()
    c.executescript("""
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'donor',
        phone TEXT,
        blood_type TEXT,
        city TEXT,
        age INTEGER,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS donors (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        blood_type TEXT NOT NULL,
        phone TEXT,
        address TEXT,
        last_donation_date TEXT,
        status TEXT DEFAULT 'active',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS donations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        donor_id INTEGER NOT NULL,
        donation_date TEXT NOT NULL,
        volume_ml INTEGER NOT NULL,
        blood_type TEXT NOT NULL,
        note TEXT,
        FOREIGN KEY (donor_id) REFERENCES donors(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS blood_inventory (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        blood_type TEXT NOT NULL UNIQUE,
        units_available INTEGER NOT NULL DEFAULT 0,
        last_updated TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS blood_requests (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        patient_name TEXT NOT NULL,
        blood_type TEXT NOT NULL,
        units INTEGER NOT NULL,
        urgency TEXT NOT NULL,
        hospital TEXT NOT NULL,
        contact TEXT NOT NULL,
        notes TEXT,
        status TEXT NOT NULL DEFAULT 'open',
        created_by INTEGER,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    """)

    # Idempotent migrations: add columns missing on older databases
    def _ensure_col(table, col, decl):
        cols = [r[1] for r in c.execute(f"PRAGMA table_info({table})").fetchall()]
        if col not in cols:
            c.execute(f"ALTER TABLE {table} ADD COLUMN {col} {decl}")
    for col, decl in (("phone","TEXT"), ("blood_type","TEXT"),
                      ("city","TEXT"), ("age","INTEGER")):
        _ensure_col("users", col, decl)

    # Seed default inventory
    defaults = [('A+',156),('A-',84),('B+',130),('B-',36),
                ('O+',164),('O-',24),('AB+',110),('AB-',44)]
    for bt, units in defaults:
        c.execute("INSERT OR IGNORE INTO blood_inventory (blood_type, units_available) VALUES (?, ?)", (bt, units))

    # Seed default admin (admin@lifeflow.in / admin123) — change password after first login
    c.execute("SELECT id FROM users WHERE email = ?", ("admin@lifeflow.in",))
    if not c.fetchone():
        c.execute(
            "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)",
            ("LifeFlow Admin", "admin@lifeflow.in",
             generate_password_hash("admin123"), "admin"),
        )

    conn.commit()
    conn.close()

# ─────────────────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────────────────
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

def err(msg, code=400):
    return jsonify({"ok": False, "error": msg}), code

def ok(payload=None, **kw):
    data = {"ok": True}
    if payload is not None:
        data.update(payload)
    data.update(kw)
    return jsonify(data)

def current_user():
    uid = session.get("user_id")
    if not uid:
        return None
    conn = get_db()
    row = conn.execute(
        "SELECT id, name, email, role, phone, blood_type, city, age, created_at "
        "FROM users WHERE id = ?", (uid,)
    ).fetchone()
    conn.close()
    return dict(row) if row else None

def login_required(f):
    @wraps(f)
    def w(*a, **kw):
        if not session.get("user_id"):
            return err("Authentication required", 401)
        return f(*a, **kw)
    return w

def admin_required(f):
    @wraps(f)
    def w(*a, **kw):
        u = current_user()
        if not u or u["role"] != "admin":
            return err("Admin access required", 403)
        return f(*a, **kw)
    return w

# ─────────────────────────────────────────────────────────
# Auth API
# ─────────────────────────────────────────────────────────
@app.post("/api/register")
def api_register():
    data = request.get_json(silent=True) or request.form.to_dict()
    name  = (data.get("name")  or f"{data.get('first','').strip()} {data.get('last','').strip()}").strip()
    email = (data.get("email") or "").strip().lower()
    pw    = data.get("password") or ""
    phone = (data.get("phone") or "").strip()
    blood = (data.get("blood") or data.get("blood_type") or "").strip()
    city  = (data.get("city")  or "").strip()
    age   = data.get("age")

    if not name:                    return err("Name is required")
    if not EMAIL_RE.match(email):   return err("Please enter a valid email")
    if len(pw) < 6:                 return err("Password must be at least 6 characters")

    try:
        age_int = int(age) if age not in (None, "", " ") else None
    except (TypeError, ValueError):
        return err("Age must be a number")

    conn = get_db()
    try:
        cur = conn.execute(
            "INSERT INTO users (name, email, password_hash, role, phone, blood_type, city, age) "
            "VALUES (?, ?, ?, 'donor', ?, ?, ?, ?)",
            (name, email, generate_password_hash(pw), phone, blood, city, age_int),
        )
        uid = cur.lastrowid
        if blood:
            conn.execute(
                "INSERT INTO donors (user_id, blood_type, phone, address) VALUES (?,?,?,?)",
                (uid, blood, phone, city),
            )
        conn.commit()
    except sqlite3.IntegrityError:
        conn.close()
        return err("An account with that email already exists", 409)
    conn.close()

    session["user_id"] = uid
    return ok({"user": current_user()})

@app.post("/api/login")
def api_login():
    data = request.get_json(silent=True) or request.form.to_dict()
    email = (data.get("email") or "").strip().lower()
    pw    = data.get("password") or ""
    if not email or not pw:
        return err("Email and password are required")

    conn = get_db()
    row = conn.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
    conn.close()
    if not row or not check_password_hash(row["password_hash"], pw):
        return err("Invalid email or password", 401)

    session["user_id"] = row["id"]
    return ok({"user": current_user()})

@app.post("/api/logout")
def api_logout():
    session.clear()
    return ok()

@app.get("/api/me")
def api_me():
    u = current_user()
    return ok({"user": u}) if u else jsonify({"ok": False, "user": None}), 200

# ─────────────────────────────────────────────────────────
# Domain API
# ─────────────────────────────────────────────────────────
@app.get("/api/inventory")
def api_inventory():
    conn = get_db()
    rows = conn.execute(
        "SELECT blood_type, units_available, last_updated FROM blood_inventory ORDER BY blood_type"
    ).fetchall()
    conn.close()
    return ok({"inventory": [dict(r) for r in rows]})

@app.get("/api/donors")
def api_donors_list():
    conn = get_db()
    rows = conn.execute("""
        SELECT d.id, d.blood_type, d.phone, d.address, d.status,
               u.name, u.email, u.city
        FROM donors d JOIN users u ON u.id = d.user_id
        ORDER BY d.created_at DESC
    """).fetchall()
    conn.close()
    return ok({"donors": [dict(r) for r in rows]})

@app.post("/api/requests")
def api_request_create():
    data = request.get_json(silent=True) or request.form.to_dict()
    required = ["patient", "blood", "units", "urgency", "hospital", "contact"]
    for k in required:
        if not data.get(k):
            return err(f"Field '{k}' is required")
    try:
        units = int(data["units"])
        if units < 1: raise ValueError
    except (TypeError, ValueError):
        return err("Units must be a positive number")

    conn = get_db()
    cur = conn.execute(
        "INSERT INTO blood_requests (patient_name, blood_type, units, urgency, hospital, contact, notes, created_by) "
        "VALUES (?,?,?,?,?,?,?,?)",
        (data["patient"], data["blood"], units, data["urgency"],
         data["hospital"], data["contact"], data.get("notes",""),
         session.get("user_id")),
    )
    conn.commit()
    rid = cur.lastrowid
    conn.close()
    return ok({"request_id": rid})

@app.get("/api/requests")
def api_request_list():
    conn = get_db()
    rows = conn.execute(
        "SELECT * FROM blood_requests ORDER BY created_at DESC LIMIT 100"
    ).fetchall()
    conn.close()
    return ok({"requests": [dict(r) for r in rows]})

# ─────────────────────────────────────────────────────────
# Admin API
# ─────────────────────────────────────────────────────────
@app.get("/api/admin/stats")
@admin_required
def admin_stats():
    conn = get_db()
    stats = {
        "users":     conn.execute("SELECT COUNT(*) FROM users").fetchone()[0],
        "donors":    conn.execute("SELECT COUNT(*) FROM donors").fetchone()[0],
        "requests":  conn.execute("SELECT COUNT(*) FROM blood_requests").fetchone()[0],
        "open_reqs": conn.execute("SELECT COUNT(*) FROM blood_requests WHERE status='open'").fetchone()[0],
    }
    conn.close()
    return ok({"stats": stats})

@app.get("/api/admin/users")
@admin_required
def admin_users():
    conn = get_db()
    rows = conn.execute(
        "SELECT id, name, email, role, phone, blood_type, city, age, created_at FROM users ORDER BY created_at DESC"
    ).fetchall()
    conn.close()
    return ok({"users": [dict(r) for r in rows]})

@app.delete("/api/admin/users/<int:uid>")
@admin_required
def admin_delete_user(uid):
    if uid == session.get("user_id"):
        return err("You cannot delete your own account", 400)
    conn = get_db()
    conn.execute("DELETE FROM users WHERE id = ?", (uid,))
    conn.commit()
    conn.close()
    return ok()

# ─────────────────────────────────────────────────────────
# Static frontend
# ─────────────────────────────────────────────────────────
@app.get("/")
def root():
    return send_from_directory(FRONTEND_DIR, "welcome.html")

@app.get("/<path:filename>")
def static_files(filename):
    # Block direct access to backend / database paths
    if filename.startswith(("backend/", "database/")):
        return ("Forbidden", 403)
    full = os.path.join(FRONTEND_DIR, filename)
    if os.path.isfile(full):
        return send_from_directory(FRONTEND_DIR, filename)
    return ("Not Found", 404)

# ─────────────────────────────────────────────────────────
# Entrypoint
# ─────────────────────────────────────────────────────────
# Initialize DB on import so `flask run` / WSGI servers also work
init_db()

if __name__ == "__main__":
    print("┌─────────────────────────────────────────────────┐")
    print("│  LifeFlow running on http://localhost:8000      │")
    print("│  Default admin: admin@lifeflow.in / admin123    │")
    print("└─────────────────────────────────────────────────┘")
    app.run(host="0.0.0.0", port=8000, debug=False)
