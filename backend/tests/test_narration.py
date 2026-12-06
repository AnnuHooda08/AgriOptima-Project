from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.routes import narration
from app.routes.auth import require_account


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setitem(app.dependency_overrides, require_account, lambda: {"id": "test-account"})
    return TestClient(app)


def test_no_credentials_returns_offline_signal(client, monkeypatch):
    monkeypatch.delenv("AZURE_SPEECH_KEY", raising=False)
    response = client.post("/api/narration", json={"language": "pa", "text": "ਪੰਜਾਬੀ"})
    assert response.status_code == 204


@pytest.mark.parametrize(("language", "voice"), [("pa", "pa-IN-OjasNeural"), ("hi", "hi-IN-SwaraNeural")])
def test_neural_voice_and_literal_ssml_text(client, monkeypatch, language, voice):
    monkeypatch.setenv("AZURE_SPEECH_KEY", "test-key")
    monkeypatch.setenv("AZURE_SPEECH_REGION", "centralindia")
    monkeypatch.setattr(narration, "limit", lambda *_: None)

    def provider(url, *, data, headers, **_):
        assert url == "https://centralindia.tts.speech.microsoft.com/cognitiveservices/v1"
        assert headers["Ocp-Apim-Subscription-Key"] == "test-key"
        assert f'name="{voice}"'.encode() in data
        assert b'&lt;example&gt; &amp; text' in data
        assert b'rate="-25%"' in data
        return SimpleNamespace(status_code=200, content=b"audio-example")

    monkeypatch.setattr(narration.requests, "post", provider)
    response = client.post("/api/narration", json={"language": language, "text": "<example> & text", "slow": True})
    assert response.status_code == 200
    assert response.headers["content-type"] == "audio/mpeg"
    assert response.content == b"audio-example"


def test_requires_account():
    response = TestClient(app).post("/api/narration", json={"language": "hi", "text": "नमस्ते"})
    assert response.status_code == 401
