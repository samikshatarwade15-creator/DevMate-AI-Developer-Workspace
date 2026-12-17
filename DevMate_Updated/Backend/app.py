import os
import re
import sqlite3
import secrets
import requests
from functools import wraps
from flask import Flask, request, jsonify, session
from flask_cors import CORS
from dotenv import load_dotenv
from werkzeug.security import generate_password_hash, check_password_hash

load_dotenv()

FRONTEND_ORIGIN = os.getenv("FRONTEND_ORIGIN", "").strip().rstrip("/")
LOCAL_ORIGIN_PATTERN = r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$"
ALLOWED_ORIGINS = [LOCAL_ORIGIN_PATTERN]
if FRONTEND_ORIGIN:
    ALLOWED_ORIGINS.append(FRONTEND_ORIGIN)

# Render serves the frontend over HTTPS. Keep local HTTP development on Lax cookies.
COOKIE_SECURE = FRONTEND_ORIGIN.startswith("https://")

app = Flask(__name__)
app.secret_key = os.getenv("SECRET_KEY") or secrets.token_hex(32)
app.config.update(
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SAMESITE="None" if COOKIE_SECURE else "Lax",
    SESSION_COOKIE_SECURE=COOKIE_SECURE,
    PERMANENT_SESSION_LIFETIME=60 * 60 * 24 * 7,
)
CORS(
    app,
    resources={r"/*": {"origins": ALLOWED_ORIGINS}},
    supports_credentials=True
)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATABASE = os.path.join(BASE_DIR, "devmate_users.db")

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "").strip()
GEMINI_CONFIGURED = bool(GEMINI_API_KEY and GEMINI_MODEL)
REQUEST_TIMEOUT = int(os.getenv("REQUEST_TIMEOUT", "180"))

SYSTEM_PROMPT = (
    "You are DevMate, a helpful programming assistant inside a developer workspace. "
    "Explain concepts clearly for beginners. When debugging, identify the likely cause "
    "and provide corrected code where useful. Be accurate, practical, and structured."
)

def get_db():
    connection = sqlite3.connect(DATABASE)
    connection.row_factory = sqlite3.Row
    return connection

def init_db():
    with get_db() as db:
        db.execute("""
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                email TEXT NOT NULL UNIQUE COLLATE NOCASE,
                password_hash TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)
        db.commit()

init_db()

def login_required(route_function):
    @wraps(route_function)
    def wrapped(*args, **kwargs):
        if "user_id" not in session:
            return jsonify({"error": "Please log in to use this feature."}), 401
        return route_function(*args, **kwargs)
    return wrapped

@app.get("/")
def home():
    return jsonify({
        "message": "DevMate backend is running!",
        "model": GEMINI_MODEL or None
    })

@app.post("/auth/register")
def register():
    data = request.get_json(silent=True) or {}
    email = str(data.get("email", "")).strip().lower()
    password = str(data.get("password", ""))

    if not email or not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
        return jsonify({"error": "Please enter a valid email address."}), 400
    if len(password) < 8:
        return jsonify({"error": "Password must be at least 8 characters long."}), 400

    password_hash = generate_password_hash(password)
    try:
        with get_db() as db:
            cursor = db.execute(
                "INSERT INTO users (email, password_hash) VALUES (?, ?)",
                (email, password_hash)
            )
            db.commit()
            session.clear()
            session["user_id"] = cursor.lastrowid
            session["email"] = email
            session.permanent = True
        return jsonify({"message": "Account created successfully.", "email": email}), 201
    except sqlite3.IntegrityError:
        return jsonify({"error": "An account with this email already exists. Please log in."}), 409

@app.post("/auth/login")
def login():
    data = request.get_json(silent=True) or {}
    email = str(data.get("email", "")).strip().lower()
    password = str(data.get("password", ""))

    with get_db() as db:
        user = db.execute(
            "SELECT id, email, password_hash FROM users WHERE email = ?",
            (email,)
        ).fetchone()

    if user is None or not check_password_hash(user["password_hash"], password):
        return jsonify({"error": "Incorrect email or password."}), 401

    session.clear()
    session["user_id"] = user["id"]
    session["email"] = user["email"]
    session.permanent = True
    return jsonify({"message": "Login successful.", "email": user["email"]})

@app.get("/auth/me")
def current_user():
    if "user_id" not in session:
        return jsonify({"logged_in": False}), 401
    return jsonify({"logged_in": True, "email": session.get("email")})

@app.post("/auth/logout")
def logout():
    session.clear()
    return jsonify({"message": "Logged out successfully."})

@app.get("/health")
def health():
    return jsonify({
        "backend": "running",
        "gemini_key_detected": bool(GEMINI_API_KEY),
        "gemini_model_detected": bool(GEMINI_MODEL),
        "ai_configured": bool(GEMINI_API_KEY and GEMINI_MODEL)
    })

@app.post("/chat")
@login_required
def chat():
    if not GEMINI_CONFIGURED:
        return jsonify({
            "error": "AI Assistant setup is pending. Hosted AI configuration is required."
        }), 503

    data = request.get_json(silent=True) or {}
    user_message = str(data.get("message", "")).strip()
    if not user_message:
        return jsonify({"error": "Please enter a message."}), 400

    history = data.get("history", [])
    contents = []

    if isinstance(history, list):
        for item in history[-12:]:
            if not isinstance(item, dict):
                continue
            role = item.get("role")
            content = item.get("content")
            if role in ("user", "assistant") and isinstance(content, str) and content.strip():
                gemini_role = "model" if role == "assistant" else "user"
                text = content[:12000]
                if contents and contents[-1]["role"] == gemini_role:
                    contents[-1]["parts"][0]["text"] += "\n" + text
                else:
                    contents.append({
                        "role": gemini_role,
                        "parts": [{"text": text}]
                    })

    if contents and contents[0]["role"] == "model":
        contents = contents[1:]

    if contents and contents[-1]["role"] == "user":
        contents[-1]["parts"][0]["text"] += "\n" + user_message
    else:
        contents.append({"role": "user", "parts": [{"text": user_message}]})

    try:
        response = requests.post(
            f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent",
            headers={
                "x-goog-api-key": GEMINI_API_KEY,
                "Content-Type": "application/json"
            },
            json={
                "systemInstruction": {"parts": [{"text": SYSTEM_PROMPT}]},
                "contents": contents
            },
            timeout=REQUEST_TIMEOUT
        )
        response.raise_for_status()
    except requests.exceptions.Timeout:
        return jsonify({"error": "The Gemini API timed out. Try again later."}), 504
    except requests.exceptions.ConnectionError:
        app.logger.exception("Could not connect to the Gemini API")
        return jsonify({"error": "Could not connect to the Gemini API. Try again later."}), 503
    except requests.exceptions.HTTPError:
        status_code = response.status_code
        app.logger.warning("Gemini API returned HTTP %s", status_code)
        if status_code == 429:
            return jsonify({"error": "The Gemini API rate limit was reached. Try again later."}), 429
        return jsonify({"error": f"The Gemini API returned an error (HTTP {status_code})."}), 502
    except requests.RequestException:
        app.logger.exception("Gemini API request failed")
        return jsonify({"error": "The Gemini API request failed."}), 502

    try:
        result = response.json()
    except ValueError:
        return jsonify({"error": "The Gemini API returned invalid JSON."}), 502

    candidates = result.get("candidates") if isinstance(result, dict) else None
    first_candidate = candidates[0] if isinstance(candidates, list) and candidates else None
    response_content = first_candidate.get("content") if isinstance(first_candidate, dict) else None
    parts = response_content.get("parts") if isinstance(response_content, dict) else None
    reply = "".join(
        part.get("text", "")
        for part in parts or []
        if isinstance(part, dict) and isinstance(part.get("text"), str) and not part.get("thought", False)
    ).strip()
    if not reply:
        return jsonify({"error": "The Gemini API returned an invalid or empty response."}), 502

    return jsonify({"reply": reply})

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=True)
