"""Shadowing Player is for one user on this Mac only.

- The server binds to 127.0.0.1 by default.
- Requests whose Host is not localhost are refused (DNS rebinding).
- Requests from other websites are refused (Origin / Sec-Fetch-Site),
  except top-level navigations such as the Google OAuth redirect.
- No allow-all CORS.
"""
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parents[1]


@pytest.fixture(scope="module")
def server_module():
    import server
    return server


@pytest.fixture
def client(server_module):
    return TestClient(server_module.app, base_url="http://localhost:8080")


def test_default_host_is_loopback(server_module, monkeypatch):
    monkeypatch.delenv("HOST", raising=False)
    assert server_module.default_host() == "127.0.0.1"


def test_local_host_is_served(client):
    assert client.get("/health").status_code == 200


@pytest.mark.parametrize("host", ["127.0.0.1:8080", "[::1]:8080", "localhost"])
def test_loopback_host_variants_are_served(client, host):
    assert client.get("/health", headers={"host": host}).status_code == 200


def test_foreign_host_is_refused(client):
    res = client.get("/health", headers={"host": "evil.example.com"})
    assert res.status_code == 403


def test_cross_site_origin_is_refused(client):
    res = client.post("/api/settings/", json={}, headers={"origin": "https://evil.example.com"})
    assert res.status_code == 403


def test_same_origin_post_passes_the_guard(client, monkeypatch):
    from backend.routers import settings as settings_router
    saved = {}
    monkeypatch.setattr(settings_router, "load_settings", lambda: {})
    monkeypatch.setattr(settings_router, "save_settings", lambda s: saved.update(s))

    res = client.post("/api/settings/", json={}, headers={"origin": "http://localhost:8080"})
    assert res.status_code == 200


def test_cross_site_fetch_without_origin_is_refused(client):
    res = client.get("/api/settings/", headers={"sec-fetch-site": "cross-site", "sec-fetch-mode": "no-cors"})
    assert res.status_code == 403


def test_cross_site_navigation_is_allowed_for_oauth_redirect(client):
    res = client.get(
        "/api/auth/google/callback?error=access_denied",
        headers={"sec-fetch-site": "cross-site", "sec-fetch-mode": "navigate"},
    )
    assert res.status_code == 200


def test_no_allow_all_cors(client):
    res = client.options("/api/settings/", headers={
        "origin": "https://evil.example.com",
        "access-control-request-method": "POST",
    })
    assert res.headers.get("access-control-allow-origin") not in ("*", "https://evil.example.com")


def test_oauth_callback_escapes_error(client):
    res = client.get("/api/auth/google/callback", params={"error": "<script>alert(1)</script>"})
    assert "<script>alert(1)</script>" not in res.text
    assert "&lt;script&gt;" in res.text


@pytest.mark.parametrize("name", ["render.yaml", "vercel.json", ".vercelignore", "Dockerfile", "Procfile"])
def test_public_deploy_configs_are_gone(name):
    assert not (ROOT / name).exists()


def test_frontend_files_are_revalidated(client):
    res_root = client.get("/")
    assert res_root.status_code == 200
    assert res_root.headers.get("cache-control") == "no-cache"

    dist_assets = ROOT / "frontend" / "dist" / "assets"
    asset_files = list(dist_assets.glob("*.js")) if dist_assets.exists() else []
    assert asset_files, "Built frontend/dist/assets JS bundle must exist"
    asset_path = f"/assets/{asset_files[0].name}"
    res_asset = client.get(asset_path)
    assert res_asset.status_code == 200
    assert res_asset.headers.get("cache-control") == "no-cache"


def test_spa_fallback_does_not_mask_api_404(client):
    res = client.get("/api/nonexistent-endpoint")
    assert res.status_code == 404


def test_allowed_hosts_env_permits_tailscale_host_and_origin(client, monkeypatch):
    from backend.routers import settings as settings_router
    monkeypatch.setenv("ALLOWED_HOSTS", "oracle-quant.tailfcec2f.ts.net")
    monkeypatch.setattr(settings_router, "load_settings", lambda: {})
    monkeypatch.setattr(settings_router, "save_settings", lambda s: None)

    ok_get = client.get("/health", headers={"host": "oracle-quant.tailfcec2f.ts.net:8080"})
    assert ok_get.status_code == 200

    ok_post = client.post(
        "/api/settings/",
        json={},
        headers={
            "host": "oracle-quant.tailfcec2f.ts.net:8080",
            "origin": "https://oracle-quant.tailfcec2f.ts.net:8080",
        },
    )
    assert ok_post.status_code == 200

    bad_host = client.get("/health", headers={"host": "evil.example.com"})
    assert bad_host.status_code == 403

    bad_origin = client.post(
        "/api/settings/",
        json={},
        headers={
            "host": "oracle-quant.tailfcec2f.ts.net:8080",
            "origin": "https://evil.example.com",
        },
    )
    assert bad_origin.status_code == 403


def test_oauth_url_respects_forwarded_https_proto(client, monkeypatch):
    from backend.routers import auth as auth_router
    monkeypatch.setenv("ALLOWED_HOSTS", "oracle-quant.tailfcec2f.ts.net")
    monkeypatch.setattr(auth_router, "load_settings", lambda: {"google_client_id": "cid-123"})

    res = client.get(
        "/api/auth/google/url",
        headers={
            "host": "oracle-quant.tailfcec2f.ts.net:8080",
            "x-forwarded-proto": "https",
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["success"] is True
    assert "redirect_uri=https%3A%2F%2Foracle-quant.tailfcec2f.ts.net%3A8080%2Fapi%2Fauth%2Fgoogle%2Fcallback" in body["auth_url"]


def test_video_stream_sets_private_cache_control_and_supports_range(client, monkeypatch, tmp_path):
    from backend.routers import video as video_router
    sample = tmp_path / "ep.mp4"
    sample.write_bytes(b"0123456789abcdef")
    monkeypatch.setattr(video_router, "find_episode", lambda key: {"video_path": str(sample)})

    res = client.get("/api/video/ep", headers={"range": "bytes=0-7"})
    assert res.status_code == 206
    assert res.content == b"01234567"
    assert res.headers.get("cache-control") == "private, max-age=86400"


def test_app_password_blocks_unauthenticated_requests_and_allows_login_cookie(client, monkeypatch):
    from backend import security
    security.reset_login_rate_limit()
    monkeypatch.setenv("APP_PASSWORD", "secret-pass")

    # /health stays open for launcher health checks
    assert client.get("/health").status_code == 200

    # Browser root redirects to /login; API returns 401
    root_res = client.get("/", follow_redirects=False)
    assert root_res.status_code == 302
    assert root_res.headers["location"] == "/login"

    api_res = client.get("/api/files")
    assert api_res.status_code == 401

    # Login page renders
    login_page = client.get("/login")
    assert login_page.status_code == 200
    assert 'type="password"' in login_page.text

    # Wrong password returns 401
    bad_login = client.post("/login", data={"password": "wrong"}, follow_redirects=False)
    assert bad_login.status_code == 401

    # Correct password sets HttpOnly session cookie and redirects to /
    ok_login = client.post("/login", data={"password": "secret-pass"}, follow_redirects=False)
    assert ok_login.status_code == 302
    assert ok_login.headers["location"] == "/"
    assert "sp_session=" in ok_login.headers.get("set-cookie", "")

    # Authenticated requests now succeed
    authed_root = client.get("/", follow_redirects=False)
    assert authed_root.status_code == 200

    # Logout clears session
    logout_res = client.post("/logout", follow_redirects=False)
    assert logout_res.status_code == 302
    assert client.get("/api/files").status_code == 401


def test_login_rate_limits_repeated_failures(client, monkeypatch):
    from backend import security
    security.reset_login_rate_limit()
    monkeypatch.setenv("APP_PASSWORD", "secret-pass")

    for _ in range(5):
        r = client.post("/login", data={"password": "wrong"}, follow_redirects=False)
        assert r.status_code == 401

    blocked = client.post("/login", data={"password": "secret-pass"}, follow_redirects=False)
    assert blocked.status_code == 429
