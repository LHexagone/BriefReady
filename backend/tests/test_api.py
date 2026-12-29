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

    alias = client.get("/health")
    assert alias.status_code == 200
    assert alias.json()["status"] == "ok"


def test_analyze_upload_txt_with_pii_redaction():
    content = b"Hi Maya,\nEmail me at maya@studio.example for a modern website."
    res = client.post(
        "/api/analyze/upload",
        files={"files": ("notes.txt", content, "text/plain")},
        data={"text": "", "mask_pii": "true"},
    )
    assert res.status_code == 200
    data = res.json()
    assert "[REDACTED EMAIL #1]" in data["normalized_text"]
    assert "maya@studio.example" not in data["normalized_text"]
    assert data["pii_redacted_server_side"] is True
    assert len(data["segments"]) >= 1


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
    res = client.post("/api/analyze", json={"text": "a" * 20001})
    assert res.status_code == 422


def test_analyze_trivial_greeting_and_gibberish_rejected():
    res_hi = client.post("/api/analyze", json={"text": "hi!"})
    assert res_hi.status_code == 422
    res_gib = client.post("/api/analyze", json={"text": "asdfghjklqwertyuiop"})
    assert res_gib.status_code == 422


def test_rate_limit_enforced_at_16th_request():
    for _ in range(15):
        res = client.post("/api/analyze", json={"text": "Need a logo ASAP."})
        assert res.status_code == 200

    res = client.post("/api/analyze", json={"text": "Need a logo ASAP."})
    assert res.status_code == 429
    assert "Retry-After" in res.headers


def test_force_fallback_sets_fallback_used_flag():
    settings.briefready_mock_mode = False
    res = client.post(
        "/api/analyze",
        json={"text": "Build a modern website quickly.", "force_fallback": True},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["fallback_used"] is True


def test_security_headers_and_oversized_body_guard():
    res = client.get("/api/health")
    assert res.headers.get("x-content-type-options") == "nosniff"
    assert res.headers.get("x-frame-options") == "DENY"
    assert res.headers.get("referrer-policy") == "no-referrer"
    assert "permissions-policy" in res.headers

    big_res = client.post(
        "/api/analyze",
        content=b"{}",
        headers={
            "Content-Type": "application/json",
            "Content-Length": str(settings.max_request_body_bytes + 100),
        },
    )
    assert big_res.status_code == 413


def test_proxy_aware_rate_limit_separates_clients():
    for _ in range(15):
        res = client.post(
            "/api/analyze",
            json={"text": "Need a logo ASAP."},
            headers={"X-Forwarded-For": "203.0.113.10"},
        )
        assert res.status_code == 200

    blocked = client.post(
        "/api/analyze",
        json={"text": "Need a logo ASAP."},
        headers={"X-Forwarded-For": "203.0.113.10"},
    )
    assert blocked.status_code == 429

    # Different client behind same proxy has its own bucket
    allowed = client.post(
        "/api/analyze",
        json={"text": "Need a logo ASAP."},
        headers={"X-Forwarded-For": "203.0.113.20"},
    )
    assert allowed.status_code == 200


def test_analyze_upload_without_files_validates_trivial_text():
    res = client.post(
        "/api/analyze/upload",
        data={"text": "hi!", "mask_pii": "true"},
    )
    assert res.status_code == 422
