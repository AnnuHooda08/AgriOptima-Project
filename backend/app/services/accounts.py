"""SQLite account storage and revocable, signed website sessions."""

import os
import secrets
import sqlite3
from contextlib import contextmanager
from functools import lru_cache
from pathlib import Path
from time import time
from uuid import uuid4

import bcrypt
import jwt

SESSION_SECONDS = 12 * 60 * 60
ISSUER = "agrioptima"
AUDIENCE = "agrioptima-web"


@lru_cache(maxsize=4)
def initialize(path: Path) -> None:
    path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    with connect(path) as db:
        db.executescript("""
            CREATE TABLE IF NOT EXISTS accounts (
                id TEXT PRIMARY KEY,
                email TEXT NOT NULL UNIQUE,
                password_hash BLOB NOT NULL
            );
            CREATE TABLE IF NOT EXISTS sessions (
                id TEXT PRIMARY KEY,
                account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
                expires_at INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS account_profiles (
                account_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
                full_name TEXT NOT NULL,
                state TEXT NOT NULL,
                district TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS auth_settings (
                name TEXT PRIMARY KEY,
                value BLOB NOT NULL
            );
            CREATE TABLE IF NOT EXISTS auth_attempts (
                client TEXT NOT NULL,
                action TEXT NOT NULL,
                period INTEGER NOT NULL,
                attempts INTEGER NOT NULL,
                PRIMARY KEY (client, action)
            );
        """)


@contextmanager
def connect(path: Path):
    db = sqlite3.connect(path, timeout=10)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys = ON")
    try:
        with db:
            yield db
    finally:
        db.close()


def database():
    default = Path(__file__).resolve().parents[2] / ".local" / "auth.sqlite3"
    path = Path(os.environ.get("AGRI_AUTH_DB", default)).expanduser()
    initialize(path)
    return connect(path)


def signing_key() -> bytes:
    configured = os.getenv("AGRI_JWT_SECRET")
    if configured is not None:
        if len(configured.encode()) < 32:
            raise RuntimeError("AGRI_JWT_SECRET must contain at least 32 bytes")
        return configured.encode()

    with database() as db:
        row = db.execute("SELECT value FROM auth_settings WHERE name = 'jwt'").fetchone()
        if row is None:
            db.execute("INSERT OR IGNORE INTO auth_settings VALUES ('jwt', ?)", (secrets.token_bytes(32),))
            row = db.execute("SELECT value FROM auth_settings WHERE name = 'jwt'").fetchone()
        return row["value"]


def allow_attempt(client: str, action: str, limit: int) -> bool:
    period = int(time()) // 300
    with database() as db:
        db.execute("DELETE FROM auth_attempts WHERE period < ?", (period,))
        db.execute(
            """INSERT INTO auth_attempts VALUES (?, ?, ?, 1)
               ON CONFLICT(client, action) DO UPDATE SET attempts = attempts + 1""",
            (client, action, period),
        )
        row = db.execute(
            "SELECT attempts FROM auth_attempts WHERE client = ? AND action = ?", (client, action)
        ).fetchone()
        return row["attempts"] <= limit


def create_account(email: str, password: bytes, profile: dict[str, str]) -> dict | None:
    account = {"id": uuid4().hex, "email": email, **profile}
    password_hash = bcrypt.hashpw(password, bcrypt.gensalt(rounds=12))
    with database() as db:
        result = db.execute(
            """INSERT INTO accounts (id, email, password_hash) VALUES (?, ?, ?)
               ON CONFLICT(email) DO NOTHING""",
            (account["id"], email, password_hash),
        )
        if not result.rowcount:
            return None
        db.execute(
            """INSERT INTO account_profiles (account_id, full_name, state, district)
               VALUES (:id, :full_name, :state, :district)""",
            account,
        )
    return account


@lru_cache(maxsize=1)
def placeholder_hash() -> bytes:
    return bcrypt.hashpw(secrets.token_bytes(32), bcrypt.gensalt(rounds=12))


def verify_password(email: str, password: bytes) -> dict | None:
    with database() as db:
        row = db.execute(
            """SELECT accounts.id, email, password_hash, full_name, state, district FROM accounts
               LEFT JOIN account_profiles ON account_profiles.account_id = accounts.id
               WHERE email = ?""",
            (email,),
        ).fetchone()
    fallback = placeholder_hash()
    valid = bcrypt.checkpw(password, row["password_hash"] if row else fallback)
    if valid and row is not None:
        account = dict(row)
        del account["password_hash"]
        return account
    return None


def issue_session(account_id: str, previous_token: str | None) -> str:
    previous = session_claims(previous_token)
    now = int(time())
    session_id = uuid4().hex
    expires = now + SESSION_SECONDS
    token = jwt.encode(
        {"sub": account_id, "jti": session_id, "iat": now, "exp": expires, "iss": ISSUER, "aud": AUDIENCE},
        signing_key(),
        algorithm="HS256",
    )
    with database() as db:
        db.execute("DELETE FROM sessions WHERE expires_at <= ?", (now,))
        if previous:
            db.execute("DELETE FROM sessions WHERE id = ?", (previous["jti"],))
        db.execute("INSERT INTO sessions VALUES (?, ?, ?)", (session_id, account_id, expires))
    return token


def session_claims(token: str | None) -> dict | None:
    if not token:
        return None
    try:
        return jwt.decode(
            token,
            signing_key(),
            algorithms=["HS256"],
            issuer=ISSUER,
            audience=AUDIENCE,
            options={"require": ["sub", "jti", "iat", "exp", "iss", "aud"]},
        )
    except jwt.InvalidTokenError:
        return None


def session_account(token: str | None) -> dict | None:
    claims = session_claims(token)
    if not claims:
        return None
    with database() as db:
        row = db.execute(
            """SELECT accounts.id, accounts.email, full_name, state, district FROM accounts
               JOIN sessions ON sessions.account_id = accounts.id
               LEFT JOIN account_profiles ON account_profiles.account_id = accounts.id
               WHERE sessions.id = ? AND accounts.id = ? AND sessions.expires_at > ?""",
            (claims["jti"], claims["sub"], int(time())),
        ).fetchone()
    return dict(row) if row else None


def revoke_session(token: str | None) -> None:
    claims = session_claims(token)
    if claims:
        with database() as db:
            db.execute("DELETE FROM sessions WHERE id = ? AND account_id = ?", (claims["jti"], claims["sub"]))
