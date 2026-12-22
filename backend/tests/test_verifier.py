"""Unit tests for the Python quote verifier, offset mapper, and TBC locking."""

import json
from pathlib import Path

from app.extractor import _mock_extract
from app.sanitizer import normalize_text
from app.schemas import (
    RawBriefField,
    RawDeliverableItem,
    RawDraftBrief,
    RawExtractionResult,
    RawFeasibilityTension,
    RawRequirement,
    RawVagueTerm,
)
from app.verifier import TBC, find_quote_span, verify_extraction


def test_exact_quote_span():
    text = "Build a modern website quickly."
    span = find_quote_span(text, "modern website")
    assert span is not None
    start, end = span
    assert text[start:end] == "modern website"


def test_normalized_smart_quote_and_whitespace_span():
    text = "We’d like a   “modern”\nlanding page quickly."
    span = find_quote_span(text, 'a "modern" landing page')
    assert span is not None
    start, end = span
    assert text[start:end] == "a   “modern”\nlanding page"


def test_unverified_claims_are_dropped_and_counted():
    text = "Build a modern website quickly."
    raw = RawExtractionResult(
        extracted_requirements=[
            RawRequirement(
                type="Deliverable",
                status="Confirmed",
                risk_type="Scope",
                summary="Build a website",
                quote="Build a modern website quickly.",
            ),
            RawRequirement(
                type="Feature",
                status="Confirmed",
                risk_type="Scope",
                summary="Hallucinated blog feature",
                quote="include a full WordPress blog",
            ),
            RawRequirement(
                type="Responsibility",
                status="Missing",
                risk_type="Ownership",
                summary="Asset ownership not stated",
                quote=None,
            ),
        ],
        vague_terms=[
            RawVagueTerm(
                term="modern",
                surrounding_phrase="modern website",
                clarification_note="Clarify style.",
                risk_type="Scope",
            ),
            RawVagueTerm(
                term="synergy",
                surrounding_phrase="high synergy",
                clarification_note="Does not exist in text.",
                risk_type="Scope",
            ),
        ],
        feasibility_tensions=[
            RawFeasibilityTension(
                title="Fake tension",
                description="One quote is hallucinated.",
                risk_type="Timeline",
                quote_a="modern website",
                quote_b="launch yesterday",
            )
        ],
        draft_brief=RawDraftBrief(
            confirmed_scope=RawBriefField(
                value="5-page site (Home, About, Services, Blog, Contact)",
                supporting_quotes=[],
            ),
            timeline=RawBriefField(
                value="2 weeks",
                supporting_quotes=["ship in 2 weeks"],
            ),
        ),
        deliverables_checklist=[
            RawDeliverableItem(
                item="Hallucinated SEO package",
                status="Confirmed",
                quote="full SEO audit included",
            )
        ],
    )

    result = verify_extraction(text, raw)

    # Hallucinated requirement, vague term, and tension dropped
    assert len(result.extracted_requirements) == 2  # 1 confirmed + 1 missing
    assert len(result.vague_terms) == 1
    assert len(result.feasibility_tensions) == 0

    # Unsupported brief fields locked to "To be confirmed"
    assert result.draft_brief.confirmed_scope.value == TBC
    assert result.draft_brief.confirmed_scope.authorship == TBC
    assert result.draft_brief.timeline.value == TBC
    assert result.draft_brief.timeline.authorship == TBC

    # Unsupported deliverable downgraded to "To be confirmed"
    assert result.deliverables_checklist[0].status == TBC
    assert result.deliverables_checklist[0].quote is None

    # Filtered claims counted
    assert result.audit_summary.filtered_claims_count >= 5
    assert result.audit_summary.verified_quotes_count == 2


def test_all_15_prompts_have_100_percent_verified_offsets():
    prompts_path = Path(__file__).parent / "test_prompts.json"
    prompts = json.loads(prompts_path.read_text(encoding="utf-8"))
    assert len(prompts) == 15

    for item in prompts:
        clean = normalize_text(item["text"])
        raw = _mock_extract(clean)
        result = verify_extraction(clean, raw)

        assert result.audit_summary.input_char_count == len(clean)
        assert result.normalized_text == clean

        for req in result.extracted_requirements:
            if req.quote is not None:
                assert req.start_index is not None and req.end_index is not None
                assert clean[req.start_index : req.end_index] == req.quote

        for vt in result.vague_terms:
            assert clean[vt.start_index : vt.end_index] == vt.surrounding_phrase

        for tension in result.feasibility_tensions:
            assert clean[tension.start_a : tension.end_a] == tension.quote_a
            assert clean[tension.start_b : tension.end_b] == tension.quote_b

        for d in result.deliverables_checklist:
            if d.status == "Confirmed":
                assert d.quote is not None
                assert d.start_index is not None and d.end_index is not None
                assert clean[d.start_index : d.end_index] == d.quote

        assert len(result.client_questions) <= 7
