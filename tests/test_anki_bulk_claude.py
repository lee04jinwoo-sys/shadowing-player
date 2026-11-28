from fastapi import FastAPI
from fastapi.testclient import TestClient

from backend import anki_bridge
from backend.routers import anki as anki_router


class FakeResponse:
    def __init__(self, status_code, payload):
        self.status_code = status_code
        self._payload = payload

    def json(self):
        return self._payload


def _client():
    app = FastAPI()
    app.include_router(anki_router.router)
    return TestClient(app)


def test_claude_translator_batches_and_preserves_order():
    from backend.claude_translator import translate_sentences_batch

    calls = []

    def fake_runner(args, stdin_text, cwd, timeout):
        calls.append((args, stdin_text))
        if "Sentence 1" in stdin_text:
            return 0, '{"is_error": false, "result": "[\\"문장 1\\", \\"문장 2\\"]"}', ""
        return 0, '{"is_error": false, "result": "```json\\n[\\"문장 3\\"]\\n```"}', ""

    result = translate_sentences_batch(
        ["Sentence 1", "Sentence 2", "Sentence 3"],
        chunk_size=2,
        runner=fake_runner,
    )
    assert len(calls) == 2
    assert result == ["문장 1", "문장 2", "문장 3"]


def test_claude_translator_falls_back_to_empty_on_failure():
    from backend.claude_translator import translate_sentences_batch

    def failing_runner(args, stdin_text, cwd, timeout):
        return 1, "", "claude error"

    result = translate_sentences_batch(["Hello", "World"], chunk_size=2, runner=failing_runner)
    assert result == ["", ""]


def test_bulk_endpoint_translates_missing_and_calls_gateway(monkeypatch):
    from backend import claude_translator

    monkeypatch.setattr(
        claude_translator,
        "translate_sentences_batch",
        lambda sentences, chunk_size=25, runner=None: [f"번역:{s}" for s in sentences],
    )

    captured = {}

    class FakeSession:
        trust_env = False

        def post(self, url, json=None, timeout=None):
            captured["url"] = url
            captured["json"] = json
            captured["timeout"] = timeout
            return FakeResponse(200, {"success": True, "count": 2, "total": 2, "skipped": 0})

        def close(self):
            pass

    monkeypatch.setattr(anki_bridge, "_new_session", lambda: FakeSession())

    res = _client().post(
        "/api/anki/add-sentences-bulk",
        json={
            "items": [
                {"sentence": "First.", "translation": ""},
                {"sentence": "Second.", "translation": "이미 있음"},
            ]
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["success"] is True
    assert body["count"] == 2
    assert captured["url"].endswith("/api/cards/sentence/bulk")
    assert captured["json"]["items"] == [
        {"sentence": "First.", "translation": "번역:First."},
        {"sentence": "Second.", "translation": "이미 있음"},
    ]
