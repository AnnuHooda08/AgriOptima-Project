import os
from typing import Annotated
from urllib.parse import urlsplit

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, EmailStr, SecretStr, StringConstraints

from app.services import accounts

router = APIRouter(prefix="/auth")
COOKIE = "agrioptima_session"
COOKIE_PATH = "/api"
LEGACY_COOKIE_PATH = "/api/auth"
LOOPBACK = {"localhost", "127.0.0.1", "::1"}
NO_STORE = {"Cache-Control": "no-store"}


class Credentials(BaseModel):
    email: EmailStr
    password: SecretStr


ProfileText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]


class SignupCredentials(Credentials):
    full_name: ProfileText
    state: ProfileText
    district: ProfileText


class Account(BaseModel):
    id: str
    email: str
    full_name: str | None = None
    state: str | None = None
    district: str | None = None


def origin_guard(request: Request) -> None:
    if request.headers.get("content-type", "").split(";", 1)[0].strip().lower() != "application/json":
        raise HTTPException(415, "Use a JSON request.")
    origin = request.headers.get("origin")
    if not origin:
        return
    allowed = {value.strip().rstrip("/") for value in os.getenv("AGRI_AUTH_ORIGINS", "").split(",")}
    server_origin = f"{request.url.scheme}://{request.url.netloc}"
    try:
        client = urlsplit(origin)
    except ValueError:
        raise HTTPException(403, "This sign-in request is not allowed.") from None
    local = request.url.hostname in LOOPBACK and client.hostname in LOOPBACK and client.scheme in {"http", "https"}
    if request.headers.get("sec-fetch-site") not in {None, "same-origin"} or not (
        origin == server_origin or origin in allowed or local
    ):
        raise HTTPException(403, "This sign-in request is not allowed.")


def limit(request: Request, action: str, threshold: int) -> None:
    client = request.client.host if request.client else "unknown"
    if not accounts.allow_attempt(client, action, threshold):
        raise HTTPException(429, "Too many attempts. Try again in a few minutes.", headers={"Retry-After": "300"})


def secure_cookie(request: Request) -> bool:
    return request.url.scheme == "https" or request.url.hostname not in LOOPBACK


def set_session_cookie(request: Request, response: Response, token: str) -> None:
    response.delete_cookie(COOKIE, path=LEGACY_COOKIE_PATH, httponly=True, secure=secure_cookie(request), samesite="lax")
    response.set_cookie(
        COOKIE, token, max_age=accounts.SESSION_SECONDS, path=COOKIE_PATH,
        httponly=True, secure=secure_cookie(request), samesite="lax",
    )


def start_session(request: Request, response: Response, account: dict) -> dict:
    token = accounts.issue_session(account["id"], request.cookies.get(COOKIE))
    response.headers.update(NO_STORE)
    set_session_cookie(request, response, token)
    return account


def require_account(request: Request) -> dict:
    account = accounts.session_account(request.cookies.get(COOKIE))
    if account is None:
        raise HTTPException(401, "Sign in to use AgriOptima.", headers=NO_STORE)
    return account


@router.post("/signup", response_model=Account, status_code=201, dependencies=[Depends(origin_guard)])
def signup(credentials: SignupCredentials, request: Request, response: Response):
    limit(request, "signup", 10)
    password = credentials.password.get_secret_value()
    encoded = password.encode("utf-8")
    if len(password) < 8 or len(encoded) > 72:
        raise HTTPException(422, "Use at least 8 characters and at most 72 bytes for your password.")
    profile = credentials.model_dump(include={"full_name", "state", "district"})
    account = accounts.create_account(str(credentials.email).casefold(), encoded, profile)
    if account is None:
        raise HTTPException(409, "An account already uses this email. Sign in instead.")
    return start_session(request, response, account)


@router.post("/login", response_model=Account, dependencies=[Depends(origin_guard)])
def login(credentials: Credentials, request: Request, response: Response):
    limit(request, "login", 15)
    password = credentials.password.get_secret_value().encode("utf-8")
    account = accounts.verify_password(str(credentials.email).casefold(), password) if len(password) <= 72 else None
    if account is None:
        raise HTTPException(401, "Email or password is incorrect.", headers=NO_STORE)
    return start_session(request, response, account)


@router.get("/me", response_model=Account)
def me(request: Request, response: Response, account: dict = Depends(require_account)):
    response.headers.update(NO_STORE)
    set_session_cookie(request, response, request.cookies[COOKIE])
    return account


@router.post("/logout", dependencies=[Depends(origin_guard)])
def logout(request: Request, response: Response):
    accounts.revoke_session(request.cookies.get(COOKIE))
    response.headers.update(NO_STORE)
    response.delete_cookie(COOKIE, path=COOKIE_PATH, httponly=True, secure=secure_cookie(request), samesite="lax")
    response.delete_cookie(COOKIE, path=LEGACY_COOKIE_PATH, httponly=True, secure=secure_cookie(request), samesite="lax")
    return {"signed_out": True}
