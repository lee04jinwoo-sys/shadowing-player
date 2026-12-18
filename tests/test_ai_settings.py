from pathlib import Path
from types import SimpleNamespace

from fastapi import FastAPI
from fastapi.testclient import TestClient

from backend import ai_bridge, app_dirs
from backend.routers import ai as ai_router
from backend.routers import settings as settings_router


def test_ai_explain_uses_api_key_saved_via_settings_without_restart(tmp_path: Path, monkeypatch):
    monkeypatch.delenv("GOOGLE_API_KEY", raising=False)
    monkeypatch.setattr(ai_bridge, "client", None, raising=False)
    monkeypatch.setattr(ai_bridge, "GOOGLE_API_KEY", None, raising=False)

    monkeypatch.setattr(app_dirs, "APP_SUPPORT_DIR", tmp_path)
    monkeypatch.setattr(app_dirs, "SETTINGS_PATH", tmp_path / "settings.json")
    monkeypatch.setattr(app_dirs, "LOG_DIR", tmp_path / "logs")
    monkeypatch.setattr(app_dirs, "SUBTITLE_CACHE_DIR", tmp_path / "subtitle_cache")
    monkeypatch.setattr(app_dirs, "LOG_FILE_PATH", tmp_path / "logs" / "app.log")
    monkeypatch.setattr("backend.services.episode_service.get_episodes", lambda force_refresh=False: [])

    seen_keys: list[str] = []

    class FakeModels:
        def generate_content(self, model: str, contents: str):
            return SimpleNamespace(text="1. 뜻: 테스트\n2. 핵심: OK")

    class FakeClient:
        def __init__(self, api_key: str):
            seen_keys.append(api_key)
            self.models = FakeModels()

    monkeypatch.setattr(ai_bridge.genai, "Client", FakeClient)

    app = FastAPI()
    app.include_router(settings_router.router)
    app.include_router(ai_router.router)
    client = TestClient(app)

    save_res = client.post("/api/settings/", json={"google_api_key": "AIzaDynamicKey999"})
    assert save_res.status_code == 200

    explain_res = client.post("/api/ai/explain", json={"sentence": "Kids, breakfast!"})
    assert explain_res.status_code == 200
    body = explain_res.json()
    assert body["success"] is True
    assert "테스트" in body["explanation"]
    assert seen_keys == ["AIzaDynamicKey999"]


def test_ai_explain_supports_chinese_lang(monkeypatch):
    seen_prompts: list[str] = []

    class FakeModels:
        def generate_content(self, model: str, contents: str):
            seen_prompts.append(contents)
            return SimpleNamespace(text="1. 意思：孩子们，吃早饭了！")

    class FakeClient:
        def __init__(self, api_key: str):
            self.models = FakeModels()

    monkeypatch.setenv("GOOGLE_API_KEY", "AIzaTestKey")
    monkeypatch.setattr(ai_bridge, "client", None, raising=False)
    monkeypatch.setattr(ai_bridge.genai, "Client", FakeClient)

    app = FastAPI()
    app.include_router(ai_router.router)
    client = TestClient(app)

    res = client.post("/api/ai/explain", json={"sentence": "Kids, breakfast!", "lang": "zh"})
    assert res.status_code == 200
    assert res.json()["success"] is True
    assert len(seen_prompts) == 1
    assert "简体中文" in seen_prompts[0]


def test_dict_lookup_separates_zh_cache_and_prompt(tmp_path: Path, monkeypatch):
    from backend.routers import dict as dict_router

    cache_store: dict[str, dict] = {}
    seen_prompts: list[str] = []

    monkeypatch.setattr(dict_router, "get_cached_word", lambda k: cache_store.get(k))
    monkeypatch.setattr(dict_router, "set_cached_word", lambda k, v: cache_store.__setitem__(k, v))
    monkeypatch.setattr(dict_router, "get_google_api_key", lambda: "AIzaDictKey")

    class FakeModels:
        def generate_content(self, model: str, contents: str, config=None):
            seen_prompts.append(contents)
            if "简体中文" in contents:
                return SimpleNamespace(
                    text='{"word":"break down","lemma":"break down","phonetic":"-","pos":"idiom","meaning":"出故障, 崩溃","example":"My car broke down. (我的车坏了)","related_phrase":null}'
                )
            return SimpleNamespace(
                text='{"word":"break down","lemma":"break down","phonetic":"-","pos":"idiom","meaning":"고장 나다, 무너지다","example":"My car broke down.","related_phrase":null}'
            )

    class FakeClient:
        def __init__(self, api_key: str):
            self.models = FakeModels()

    monkeypatch.setattr(dict_router.genai, "Client", FakeClient)

    app = FastAPI()
    app.include_router(dict_router.router)
    client = TestClient(app)

    ko_res = client.post("/api/dict/lookup", json={"word": "break down", "context": "My car broke down.", "lang": "ko"})
    assert ko_res.status_code == 200
    assert ko_res.json()["meaning"] == "고장 나다, 무너지다"

    zh_res = client.post("/api/dict/lookup", json={"word": "break down", "context": "My car broke down.", "lang": "zh"})
    assert zh_res.status_code == 200
    zh_body = zh_res.json()
    assert zh_body["meaning"] == "出故障, 崩溃"
    assert zh_body["example"] == "My car broke down."
    assert any(":zh:" in k for k in cache_store.keys())
    assert len(seen_prompts) == 2
