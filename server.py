import argparse
import hmac
import html
import os
import logging
from pathlib import Path
from urllib.parse import parse_qs

from fastapi import FastAPI, HTTPException, Request
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, HTMLResponse, RedirectResponse
from dotenv import load_dotenv

# Load env variables
load_dotenv()


def parse_args() -> argparse.Namespace:
    """Parse CLI arguments."""
    parser = argparse.ArgumentParser(description="Shadowing Player Backend Server")
    parser.add_argument(
        "--port", type=int, default=int(os.getenv("PORT", "8000")),
        help="Port to listen on (default: 8000 or $PORT env var)",
    )
    # Only parse known args to avoid conflicts with uvicorn's own args
    args, _ = parser.parse_known_args()
    return args


def default_host() -> str:
    """Personal app: listen on loopback only unless HOST says otherwise."""
    return os.getenv("HOST", "127.0.0.1")


# Initialize centralized logging (file + console)
from backend.logger import setup_logging
setup_logging()

# Initialize application directories
from backend.app_dirs import ensure_directories
ensure_directories()

logger = logging.getLogger("ShadowingPlayer")

app = FastAPI(title="Shadowing Player")

# Only this Mac's own browser tab (or allowed hosts) may call the API
from backend.security import (
    LocalOnlyMiddleware,
    SESSION_COOKIE_NAME,
    SESSION_MAX_AGE_SECONDS,
    app_password,
    clear_login_failures,
    expected_session_token,
    is_login_rate_limited,
    record_login_failure,
)
app.add_middleware(LocalOnlyMiddleware)

# Import routers
from backend.routers import video, subtitle, anki, ai, youtube, export, dict as dict_router, auth as auth_router
from backend.routers import settings as settings_router

# Include routers
app.include_router(video.router)
app.include_router(subtitle.router)
app.include_router(anki.router)
app.include_router(ai.router)
app.include_router(youtube.router)
app.include_router(export.router)
app.include_router(dict_router.router)
app.include_router(settings_router.router)
app.include_router(auth_router.router)

_FRONTEND_DIR = Path(__file__).resolve().parent / "frontend"
_DIST_DIR = _FRONTEND_DIR / "dist"


@app.middleware("http")
async def revalidate_frontend(request, call_next):
    """Browser must re-check JS/CSS/HTML on each load (ETag keeps it cheap), so updates show up."""
    response = await call_next(request)
    path = request.url.path
    if (
        path == "/"
        or path.startswith("/assets/")
        or path.endswith((".html", ".js", ".css"))
    ):
        response.headers["Cache-Control"] = "no-cache"
    return response


if (_DIST_DIR / "assets").is_dir():
    app.mount("/assets", StaticFiles(directory=str(_DIST_DIR / "assets")), name="assets")


@app.api_route("/", methods=["GET", "HEAD"])
def read_root():
    index_file = _DIST_DIR / "index.html"
    if not index_file.is_file():
        raise HTTPException(status_code=503, detail="Frontend bundle not built. Run npm run build in frontend/.")
    return FileResponse(str(index_file))


@app.api_route("/health", methods=["GET", "HEAD"])
def health_check():
    return {"status": "ok"}


def _client_key(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for", "").split(",")[0].strip()
    if forwarded:
        return forwarded
    return request.client.host if request.client else "unknown"


def _login_html(error_ko: str = "", error_zh: str = "") -> str:
    err_attr = f'data-ko="{html.escape(error_ko)}" data-zh="{html.escape(error_zh)}"' if error_ko else ""
    err_block = f'<p class="err" id="err" {err_attr}>{html.escape(error_ko)}</p>' if error_ko else ""
    return f"""<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Shadowing Player — Login</title>
  <style>
    body {{ margin:0; min-height:100vh; display:grid; place-items:center; background:#141413; color:#f4f3ee; font-family:-apple-system,BlinkMacSystemFont,sans-serif; }}
    form {{ width:min(320px,90vw); padding:28px; border-radius:12px; background:#1e1e1c; border:1px solid #2e2e2a; display:flex; flex-direction:column; gap:12px; }}
    .top {{ display:flex; align-items:center; justify-content:space-between; gap:8px; }}
    h1 {{ margin:0; font-size:18px; font-weight:600; }}
    .lang {{ display:inline-flex; gap:4px; }}
    .lang button {{ padding:4px 8px; border-radius:6px; border:1px solid #3a3a35; background:transparent; color:#b8b6ae; font-size:12px; font-weight:500; cursor:pointer; }}
    .lang button.active {{ background:#e5e3dc; color:#141413; border-color:#e5e3dc; }}
    input {{ padding:10px 12px; border-radius:8px; border:1px solid #3a3a35; background:#141413; color:#f4f3ee; font-size:16px; }}
    button[type=submit] {{ padding:10px 12px; border-radius:8px; border:none; background:#e5e3dc; color:#141413; font-size:15px; font-weight:600; cursor:pointer; }}
    .err {{ margin:0; color:#f87171; font-size:13px; }}
  </style>
</head>
<body>
  <form method="post" action="/login">
    <div class="top">
      <h1>Shadowing Player</h1>
      <div class="lang">
        <button type="button" id="btn-ko">한국어</button>
        <button type="button" id="btn-zh">中文</button>
      </div>
    </div>
    {err_block}
    <input id="pw" type="password" name="password" placeholder="비밀번호" autocomplete="current-password" autofocus required />
    <button type="submit" id="submit-btn">입장</button>
  </form>
  <script>
    (function () {{
      var KEY = 'sp_ui_lang';
      var koBtn = document.getElementById('btn-ko');
      var zhBtn = document.getElementById('btn-zh');
      var pw = document.getElementById('pw');
      var sub = document.getElementById('submit-btn');
      var err = document.getElementById('err');
      function apply(lang) {{
        var zh = lang === 'zh';
        document.documentElement.lang = zh ? 'zh-CN' : 'ko';
        koBtn.className = zh ? '' : 'active';
        zhBtn.className = zh ? 'active' : '';
        pw.placeholder = zh ? '请输入密码' : '비밀번호';
        sub.textContent = zh ? '进入' : '입장';
        if (err) err.textContent = zh ? (err.getAttribute('data-zh') || '') : (err.getAttribute('data-ko') || '');
        try {{ localStorage.setItem(KEY, zh ? 'zh' : 'ko'); }} catch (e) {{}}
      }}
      var saved = 'ko';
      try {{ saved = localStorage.getItem(KEY) || 'ko'; }} catch (e) {{}}
      apply(saved === 'zh' ? 'zh' : 'ko');
      koBtn.onclick = function () {{ apply('ko'); }};
      zhBtn.onclick = function () {{ apply('zh'); }};
    }})();
  </script>
</body>
</html>"""


@app.get("/login")
def login_page():
    if not app_password():
        return RedirectResponse(url="/", status_code=302)
    return HTMLResponse(_login_html())


@app.post("/login")
async def login_submit(request: Request):
    password = app_password()
    if not password:
        return RedirectResponse(url="/", status_code=302)

    client_ip = _client_key(request)
    if is_login_rate_limited(client_ip):
        return HTMLResponse(
            _login_html(
                "시도 횟수를 초과했습니다. 15분 후 다시 시도하세요.",
                "尝试次数过多，请 15 分钟后再试。",
            ),
            status_code=429,
        )

    raw_body = (await request.body()).decode("utf-8", errors="ignore")
    submitted = (parse_qs(raw_body).get("password") or [""])[0].strip()
    if not hmac.compare_digest(submitted, password):
        record_login_failure(client_ip)
        return HTMLResponse(
            _login_html("비밀번호가 올바르지 않습니다.", "密码不正确。"),
            status_code=401,
        )

    clear_login_failures(client_ip)
    proto = request.headers.get("x-forwarded-proto", "").split(",")[0].strip().lower()
    is_https = proto == "https" or request.url.scheme == "https"
    res = RedirectResponse(url="/", status_code=302)
    res.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=expected_session_token(password),
        max_age=SESSION_MAX_AGE_SECONDS,
        httponly=True,
        samesite="lax",
        secure=is_https,
        path="/",
    )
    return res


@app.post("/logout")
def logout_submit():
    res = RedirectResponse(url="/login", status_code=302)
    res.delete_cookie(key=SESSION_COOKIE_NAME, path="/")
    return res


@app.api_route("/{full_path:path}", methods=["GET", "HEAD"])
def spa_fallback(full_path: str):
    if full_path == "api" or full_path.startswith("api/"):
        raise HTTPException(status_code=404, detail="Not Found")

    if _DIST_DIR.is_dir():
        dist_root = _DIST_DIR.resolve()
        candidate = (_DIST_DIR / full_path).resolve()
        if candidate.is_relative_to(dist_root) and candidate.is_file():
            return FileResponse(str(candidate))

        index_file = _DIST_DIR / "index.html"
        if index_file.is_file():
            return FileResponse(str(index_file))

    raise HTTPException(status_code=404, detail="Not Found")

if __name__ == "__main__":
    import uvicorn
    args = parse_args()
    host = default_host()
    logger.info(f"Starting Shadowing Player server on {host}:{args.port}")
    uvicorn.run(app, host=host, port=args.port)
