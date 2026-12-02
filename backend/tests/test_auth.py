import bcrypt
import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.routes.auth import COOKIE, COOKIE_PATH, LEGACY_COOKIE_PATH
from app.services import accounts


@pytest.fixture
def browser(monkeypatch, tmp_path):
    monkeypatch.setenv("AGRI_AUTH_DB", str(tmp_path / "auth.sqlite3"))
    monkeypatch.delenv("AGRI_JWT_SECRET", raising=False)
    with TestClient(app, base_url="https://testserver") as client:
        yield client


def test_signup_login_and_revoke_session(browser):
    credentials = {"email": "farmer@example.com", "password": "long test password"}
    profile = {"full_name": "Aman Singh", "state": "Punjab", "district": "Ludhiana"}
    assert browser.get("/api/auth/me").status_code == 401
    assert browser.get("/api/market-options").status_code == 401
    assert browser.post("/api/auth/signup", json=credentials).status_code == 422
    registered = browser.post("/api/auth/signup", json={**credentials, **profile})
    assert registered.status_code == 201
    email = registered.json()["email"]
    assert email == credentials["email"]
    assert {field: registered.json()[field] for field in profile} == profile
    attributes = registered.headers["set-cookie"].lower()
    assert all(flag in attributes for flag in ("httponly", "secure", "samesite=lax"))
    assert browser.get("/api/auth/me").json() == registered.json()
    assert browser.get("/api/market-options").status_code == 200
    with accounts.database() as db:
        row = db.execute("SELECT password_hash FROM accounts").fetchone()
        assert bcrypt.checkpw(credentials["password"].encode(), row["password_hash"])
    assert browser.post("/api/auth/signup", json={**credentials, **profile}).status_code == 409
    assert browser.post("/api/auth/login", json={**credentials, "password": "wrong"}).status_code == 401
    assert browser.post("/api/auth/login", json=credentials).status_code == 200
    issued_cookie = browser.cookies.get(COOKIE)
    assert accounts.session_account(issued_cookie) == registered.json()
    assert browser.post("/api/auth/logout", json={}).status_code == 200
    assert accounts.session_account(issued_cookie) is None
    assert browser.get("/api/auth/me").status_code == 401
    assert browser.get("/api/market-options").status_code == 401
    browser.cookies.set(COOKIE, issued_cookie, domain="testserver.local", path=COOKIE_PATH)
    assert browser.get("/api/auth/me").status_code == 401


def test_existing_session_gains_tool_access(browser):
    profile = {"full_name": "Aman Singh", "state": "Punjab", "district": "Ludhiana"}
    account = accounts.create_account("farmer@example.com", b"long test password", profile)
    token = accounts.issue_session(account["id"], None)
    browser.cookies.set(COOKIE, token, domain="testserver.local", path=LEGACY_COOKIE_PATH)
    assert browser.get("/api/market-options").status_code == 401
    assert browser.get("/api/auth/me").json() == account
    assert browser.get("/api/market-options").status_code == 200


def test_auth_rejects_cross_origin_and_bcrypt_byte_overflow(browser):
    credentials = {
        "email": "farmer@example.com", "password": "long test password",
        "full_name": "Aman Singh", "state": "Punjab", "district": "Ludhiana",
    }
    assert browser.post(
        "/api/auth/signup", json=credentials, headers={"Origin": "https://unrelated.example"}
    ).status_code == 403
    too_long = browser.post("/api/auth/signup", json={**credentials, "password": "ਅ" * 25})
    assert too_long.status_code == 422
    assert "ਅ" * 25 not in too_long.text
