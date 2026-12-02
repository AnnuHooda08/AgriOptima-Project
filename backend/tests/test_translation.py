import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.routes.auth import require_account
from app.services import translation


@pytest.fixture(autouse=True)
def clear_translation_cache():
    translation.translate.cache_clear()
    yield
    translation.translate.cache_clear()


@pytest.mark.parametrize(
    ("source", "expected"),
    [("Soil pH 6.5", "en"), ("मिट्टी की जाँच", "hi"), ("ਮਿੱਟੀ ਦੀ ਜਾਂਚ", "pa")],
)
def test_script_detection(source, expected):
    assert translation.detect_language(source) == expected


def test_neural_routing_and_cache(monkeypatch):
    calls = []

    def run_model(text, target):
        calls.append((text, target))
        return {"en": "Check the soil.", "pa": "ਮਿੱਟੀ ਦੀ ਜਾਂਚ ਕਰੋ।"}[target]

    monkeypatch.setattr(translation, "run_model", run_model)
    hindi = "मिट्टी की जाँच करें।"
    for _ in range(2):
        assert translation.translate(hindi, "hi", "pa") == ("ਮਿੱਟੀ ਦੀ ਜਾਂਚ ਕਰੋ।", False)
    assert calls == [(hindi, "en"), ("Check the soil.", "pa")]


@pytest.mark.parametrize(
    ("output", "fallback"),
    [("बारिश 25 mm है।", False), ("बारिश 52 mm है।", True), ("बारिश 25 है।", True)],
)
def test_translation_preserves_measurements(monkeypatch, output, fallback):
    monkeypatch.setattr(translation, "run_model", lambda *_: output)
    original = "Rainfall is 25 mm."
    assert translation.translate(original, "en", "hi") == (
        original if fallback else output,
        fallback,
    )


def test_api_returns_original_if_model_unavailable(monkeypatch):
    def unavailable(*_):
        raise RuntimeError("Internal model error")

    monkeypatch.setattr(translation, "run_model", unavailable)
    monkeypatch.setitem(app.dependency_overrides, require_account, lambda: {"id": "test-account"})
    response = TestClient(app).post("/api/translate", json={"text": "Check the soil.", "target": "hi"})
    assert response.status_code == 200
    assert response.json() == {"text": "Check the soil.", "source": "en", "fallback": True}
