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

OLLAMA_URL = os.getenv("OLLAMA_URL", "http://127.0.0.1:11434").rstrip("/")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "llama3.2:3b")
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
    return jsonify({"message": "DevMate backend is running!", "model": OLLAMA_MODEL})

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
    try:
        response = requests.get(f"{OLLAMA_URL}/api/tags", timeout=5)
        response.raise_for_status()
        models = response.json().get("models", [])
        available = any(
            m.get("name") == OLLAMA_MODEL or
            m.get("name", "").startswith(OLLAMA_MODEL.split(":")[0] + ":")
            for m in models
        )
        return jsonify({
            "backend": "running",
            "ollama_available": True,
            "model": OLLAMA_MODEL,
            "model_downloaded": available
        })
    except requests.RequestException:
        return jsonify({
            "backend": "running",
            "ollama_available": False,
            "model": OLLAMA_MODEL,
            "model_downloaded": False
        }), 200

@app.post("/chat")
@login_required
def chat():
    data = request.get_json(silent=True) or {}
    user_message = str(data.get("message", "")).strip()
    if not user_message:
        return jsonify({"error": "Please enter a message."}), 400

    history = data.get("history", [])
    messages = [{"role": "system", "content": SYSTEM_PROMPT}]

    if isinstance(history, list):
        for item in history[-12:]:
            if not isinstance(item, dict):
                continue
            role = item.get("role")
            content = item.get("content")
            if role in ("user", "assistant") and isinstance(content, str) and content.strip():
                messages.append({"role": role, "content": content[:12000]})

    messages.append({"role": "user", "content": user_message})

    try:
        response = requests.post(
            f"{OLLAMA_URL}/api/chat",
            json={"model": OLLAMA_MODEL, "messages": messages, "stream": False},
            timeout=REQUEST_TIMEOUT
        )
        response.raise_for_status()
        result = response.json()
        reply = result.get("message", {}).get("content", "").strip()
        if not reply:
            return jsonify({"error": "The local AI model returned an empty response."}), 502
        return jsonify({"reply": reply})
    except requests.exceptions.ConnectionError:
        app.logger.exception("Could not connect to Ollama")
        return jsonify({"error": "Cannot connect to Ollama. Open Ollama and make sure it is running."}), 503
    except requests.exceptions.Timeout:
        return jsonify({"error": "The AI took too long to respond. Try a shorter message or a smaller model."}), 504
    except requests.exceptions.HTTPError as error:
        details = ""
        try:
            details = response.json().get("error", "")
        except ValueError:
            pass
        app.logger.error("Ollama HTTP error: %s %s", error, details)
        return jsonify({"error": details or "Ollama could not process the request. Check that the model is downloaded."}), 502
    except (requests.RequestException, ValueError):
        app.logger.exception("Unexpected local AI request error")
        return jsonify({"error": "An unexpected error occurred while contacting the local AI model."}), 500

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=True)
