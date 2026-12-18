"""Keeps Shadowing Player reachable only from this Mac's own browser tab.

The server already binds to 127.0.0.1, but a web page open in the same browser
can still send requests to localhost. This middleware refuses:
- a Host header that is not a loopback name (DNS rebinding),
- an Origin header from another site,
- a cross-site fetch (Sec-Fetch-Site: cross-site) that is not a top-level
  navigation. Navigations stay allowed so the Google OAuth redirect works.
"""
import hashlib
import hmac
import os
import time
from collections import defaultdict
from http.cookies import SimpleCookie
from urllib.parse import urlsplit

from starlette.responses import JSONResponse, PlainTextResponse, RedirectResponse

LOOPBACK_HOSTS = {"localhost", "127.0.0.1", "::1"}
SESSION_COOKIE_NAME = "sp_session"
SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30  # 30 days
LOGIN_WINDOW_SECONDS = 15 * 60
LOGIN_MAX_FAILURES = 5
_AUTH_EXEMPT_PATHS = {"/health", "/login", "/logout"}
_LOGIN_FAILURES: dict[str, list[float]] = defaultdict(list)


def allowed_hosts() -> set[str]:
    """Return loopback hosts plus any comma-separated ALLOWED_HOSTS env entries (e.g. Tailscale)."""
    raw = os.getenv("ALLOWED_HOSTS", "")
    extra = {h.strip().lower() for h in raw.split(",") if h.strip()}
    return LOOPBACK_HOSTS | extra


def app_password() -> str:
    return os.getenv("APP_PASSWORD", "").strip()


def expected_session_token(password: str) -> str:
    return hmac.new(password.encode("utf-8"), b"shadowing-player-session-v1", hashlib.sha256).hexdigest()


def is_valid_session_cookie(cookie_header: str, password: str) -> bool:
    if not cookie_header or not password:
        return False
    jar = SimpleCookie()
    try:
        jar.load(cookie_header)
    except Exception:
        return False
    morsel = jar.get(SESSION_COOKIE_NAME)
    if morsel is None:
        return False
    return hmac.compare_digest(morsel.value, expected_session_token(password))


def reset_login_rate_limit() -> None:
    _LOGIN_FAILURES.clear()


def _prune_failures(client_key: str, now: float) -> list[float]:
    cutoff = now - LOGIN_WINDOW_SECONDS
    recent = [t for t in _LOGIN_FAILURES.get(client_key, []) if t > cutoff]
    if recent:
        _LOGIN_FAILURES[client_key] = recent
    else:
        _LOGIN_FAILURES.pop(client_key, None)
    return recent


def is_login_rate_limited(client_key: str) -> bool:
    return len(_prune_failures(client_key, time.monotonic())) >= LOGIN_MAX_FAILURES


def record_login_failure(client_key: str) -> None:
    now = time.monotonic()
    recent = _prune_failures(client_key, now)
    recent.append(now)
    _LOGIN_FAILURES[client_key] = recent


def clear_login_failures(client_key: str) -> None:
    _LOGIN_FAILURES.pop(client_key, None)


def _hostname(host_header: str) -> str:
    """'localhost:8080' -> 'localhost', '[::1]:8080' -> '::1'."""
    return (urlsplit(f"//{host_header}").hostname or "").lower()


def is_allowed_origin(origin: str, hosts: set[str] | None = None) -> bool:
    parts = urlsplit(origin)
    target_hosts = hosts if hosts is not None else allowed_hosts()
    return parts.scheme in ("http", "https") and (parts.hostname or "").lower() in target_hosts


def is_loopback_origin(origin: str) -> bool:
    return is_allowed_origin(origin, LOOPBACK_HOSTS)


class LocalOnlyMiddleware:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)

        headers = {k.decode("latin-1").lower(): v.decode("latin-1") for k, v in scope["headers"]}
        reason = self._refusal_reason(headers)
        if reason:
            return await PlainTextResponse(f"Forbidden: {reason}", status_code=403)(scope, receive, send)

        password = app_password()
        path = scope.get("path", "")
        if password and path not in _AUTH_EXEMPT_PATHS:
            if not is_valid_session_cookie(headers.get("cookie", ""), password):
                if path == "/api" or path.startswith("/api/"):
                    return await JSONResponse({"detail": "Authentication required"}, status_code=401)(scope, receive, send)
                return await RedirectResponse(url="/login", status_code=302)(scope, receive, send)

        return await self.app(scope, receive, send)

    @staticmethod
    def _refusal_reason(headers: dict) -> str:
        hosts = allowed_hosts()
        if _hostname(headers.get("host", "")) not in hosts:
            return "host"
        origin = headers.get("origin")
        if origin and not is_allowed_origin(origin, hosts):  # "null" (sandboxed page) is refused too
            return "origin"
        if headers.get("sec-fetch-site") == "cross-site" and headers.get("sec-fetch-mode") != "navigate":
            return "cross-site"
        return ""
