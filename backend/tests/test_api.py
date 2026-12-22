"""FastAPI endpoint tests for /api/health and /api/analyze."""

from fastapi.testclient import TestClient

from app.config import settings
from app.main import app, reset_rate_limiter

client = TestClient(app)


def setup_function() -> None:
    reset_rate_limiter()
    settings.briefready_mock_mode = True


def test_health_endpoint():
    res = client.get("/api/health")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "ok"
    assert data["mock_mode"] is True


def test_analyze_vague_sample():
    res = client.post("/api/analyze", json={"text": "Build a modern website quickly."})
    assert res.status_code == 200
    data = res.json()

    assert data["normalized_text"] == "Build a modern website quickly."
    assert data["draft_brief"]["confirmed_scope"]["value"] == "To be confirmed"
    assert data["draft_brief"]["timeline"]["value"] == "To be confirmed"
    assert data["draft_brief"]["content_and_responsibilities"]["value"] == "To be confirmed"
    assert any(vt["term"].lower() == "modern" for vt in data["vague_terms"])
    assert any(vt["term"].lower() == "quickly" for vt in data["vague_terms"])
    assert any(q["priority"] == "P0" for q in data["client_questions"])


def test_analyze_conflicting_sample_detects_tensions():
    msg = (
        "Need an e-commerce store with a custom booking portal. "
        "Make it simple & modern. Launch Friday. Need 3 weeks for copy."
    )
    res = client.post("/api/analyze", json={"text": msg})
    assert res.status_code == 200
    data = res.json()
    assert len(data["feasibility_tensions"]) >= 1
    assert data["feasibility_tensions"][0]["risk_type"] in {"Timeline", "Scope"}


def test_analyze_empty_input_rejected():
    res = client.post("/api/analyze", json={"text": "   \n  "})
    assert res.status_code == 422


def test_analyze_too_long_input_rejected():
    res = client.post("/api/analyze", json={"text": "a" * 10001})
    assert res.status_code == 422


def test_rate_limit_enforced_at_16th_request():
    for _ in range(15):
        res = client.post("/api/analyze", json={"text": "Need a logo ASAP."})
        assert res.status_code == 200

    res = client.post("/api/analyze", json={"text": "Need a logo ASAP."})
    assert res.status_code == 429
    assert "Retry-After" in res.headers
