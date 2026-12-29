"""Integration and unit tests for Improvement 2: /api/resolve and verify_resolution."""

from fastapi.testclient import TestClient

from app.config import settings
from app.main import app, reset_rate_limiter
from app.schemas import RawBriefFieldUpdate, RawResolutionResult, RawResolvedTension, ResolveRequest
from app.verifier import verify_resolution

client = TestClient(app)


def setup_function() -> None:
    reset_rate_limiter()
    settings.briefready_mock_mode = True


def _analyze_thread() -> dict:
    thread = (
        "[14/04/26, 09:12] Maya (Client): Hi! We need a modern and clean 3-page brochure site. Goal is to launch in 2 weeks.\n"
        "[14/04/26, 11:05] Maya (Client): Actually, can we add a 10-page product catalog with checkout too?"
    )
    res = client.post("/api/analyze", json={"text": thread})
    assert res.status_code == 200
    return res.json()


def test_resolve_endpoint_with_pasted_reply_and_inline_answers():
    analyzed = _analyze_thread()
    assert any(t["is_cross_message"] for t in analyzed["feasibility_tensions"])

    payload = {
        "current_brief": analyzed["draft_brief"],
        "open_tensions": analyzed["feasibility_tensions"],
        "deliverables": analyzed["deliverables_checklist"],
        "original_segments": analyzed["segments"],
        "client_reply_text": (
            "Let's do Phase 1 as the 3-page brochure site first. "
            "Target launch date is May 15. Budget is $3,000 fixed."
        ),
        "question_answers": [
            {
                "question_id": "q-4",
                "question_text": "Who supplies photos and copy?",
                "client_answer": "We will provide the final logo and product photos by May 1.",
            }
        ],
        "reply_round": 1,
    }
    res = client.post("/api/resolve", json=payload)
    assert res.status_code == 200
    diff = res.json()
    assert diff["verified_quotes_count"] >= 2
    assert len(diff["updated_brief_fields"]) >= 2
    assert any(f["field_key"] == "constraints_and_budget" for f in diff["updated_brief_fields"])
    assert any(f["field_key"] == "content_and_responsibilities" for f in diff["updated_brief_fields"])


def test_resolve_empty_payload_returns_422():
    analyzed = _analyze_thread()
    payload = {
        "current_brief": analyzed["draft_brief"],
        "open_tensions": [],
        "deliverables": [],
        "original_segments": [],
        "client_reply_text": "   ",
        "question_answers": [],
        "reply_round": 1,
    }
    res = client.post("/api/resolve", json=payload)
    assert res.status_code == 422


def test_verify_resolution_drops_unverified_quotes_and_preserves_notes():
    analyzed = _analyze_thread()
    analyzed["draft_brief"]["timeline"]["builder_notes"] = "Internal dev note"
    req = ResolveRequest(
        current_brief=analyzed["draft_brief"],
        open_tensions=analyzed["feasibility_tensions"],
        deliverables=analyzed["deliverables_checklist"],
        client_reply_text="Launch is May 15.",
        reply_round=1,
    )
    raw = RawResolutionResult(
        resolved_tensions=[
            RawResolvedTension(
                tension_id=analyzed["feasibility_tensions"][0]["id"],
                resolution_summary="Fake resolution",
                quote="this quote does not exist in reply",
            )
        ],
        updated_brief_fields=[
            RawBriefFieldUpdate(
                field_key="timeline",
                proposed_value="May 15",
                quote="Launch is May 15.",
            ),
            RawBriefFieldUpdate(
                field_key="constraints_and_budget",
                proposed_value="$99,000",
                quote="hallucinated budget quote",
            ),
        ],
    )
    diff = verify_resolution("Launch is May 15.", [], req, raw)
    assert len(diff.resolved_tensions) == 0
    assert len(diff.updated_brief_fields) == 1
    assert diff.updated_brief_fields[0].field_key == "timeline"
    assert diff.updated_brief_fields[0].has_builder_notes is True
    assert diff.filtered_claims_count == 2
    assert len(diff.filtered_claims) == 2
    assert any("tension" in fc.category.lower() for fc in diff.filtered_claims)
