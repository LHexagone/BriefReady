"""Step 3: Python quote verifier, exact/normalized offset mapper, and TBC locker."""

import unicodedata

from app.schemas import (
    AnalyzeResponse,
    AuditSummary,
    BriefField,
    ClientQuestion,
    DeliverableItem,
    DraftBrief,
    ExtractedRequirement,
    FeasibilityTension,
    RawBriefField,
    RawExtractionResult,
    VagueTerm,
    VerifiedQuote,
)

TBC = "To be confirmed"

_SMART_QUOTE_MAP = {
    "\u2018": "'",
    "\u2019": "'",
    "\u201c": '"',
    "\u201d": '"',
    "\u2013": "-",
    "\u2014": "-",
    "\u2026": "...",
    "\u00a0": " ",
}

_BRIEF_FIELD_LABELS: list[tuple[str, str]] = [
    ("project_title", "Project Title"),
    ("objective", "Objective"),
    ("confirmed_scope", "Confirmed Scope"),
    ("timeline", "Timeline"),
    ("constraints_and_budget", "Constraints & Budget"),
    ("content_and_responsibilities", "Content & Responsibilities"),
    ("definition_of_done", "Definition of Done"),
]


def _normalize_with_map(text: str) -> tuple[str, list[int]]:
    """Build a lowercase, whitespace-collapsed, smart-quote-normalized string
    together with a parallel index map back to original character offsets."""
    norm_chars: list[str] = []
    index_map: list[int] = []
    prev_was_space = True

    for idx, ch in enumerate(text):
        mapped = _SMART_QUOTE_MAP.get(ch, ch)
        mapped = unicodedata.normalize("NFKC", mapped)
        if mapped.isspace():
            if not prev_was_space:
                norm_chars.append(" ")
                index_map.append(idx)
                prev_was_space = True
            continue
        prev_was_space = False
        for sub_ch in mapped.lower():
            norm_chars.append(sub_ch)
            index_map.append(idx)

    # Trim trailing space if present
    while norm_chars and norm_chars[-1] == " ":
        norm_chars.pop()
        index_map.pop()

    return "".join(norm_chars), index_map


def find_quote_span(text: str, quote: str) -> tuple[int, int] | None:
    """Locate ``quote`` inside ``text`` and return ``(start_index, end_index)``.

    Strategy:
    1. Exact substring match.
    2. Case-insensitive exact match.
    3. Whitespace & smart-quote normalized match mapped back to original offsets.
    """
    if not quote or not quote.strip():
        return None

    candidate = quote.strip()

    # 1. Exact match
    pos = text.find(candidate)
    if pos != -1:
        return pos, pos + len(candidate)

    # 2. Case-insensitive exact match
    lower_text = text.lower()
    lower_cand = candidate.lower()
    pos = lower_text.find(lower_cand)
    if pos != -1:
        return pos, pos + len(candidate)

    # 3. Normalized match with original index map
    norm_text, index_map = _normalize_with_map(text)
    norm_cand, _ = _normalize_with_map(candidate)
    if not norm_cand:
        return None

    pos = norm_text.find(norm_cand)
    if pos == -1:
        return None

    orig_start = index_map[pos]
    orig_end = index_map[pos + len(norm_cand) - 1] + 1
    return orig_start, orig_end


def _is_tbc(value: str) -> bool:
    stripped = (value or "").strip().lower()
    return stripped in {"", "to be confirmed", "tbc", "tbd", "none", "n/a", "unknown"}


def verify_extraction(normalized_text: str, raw: RawExtractionResult) -> AnalyzeResponse:
    """Verify every extracted claim against ``normalized_text``.

    Unverified quotes are dropped and counted in ``filtered_claims_count``.
    Unsupported Draft Brief fields and Deliverables are locked to ``"To be confirmed"``.
    """
    verified_quotes_count = 0
    filtered_claims_count = 0

    # 1. Extracted Requirements
    verified_requirements: list[ExtractedRequirement] = []
    for idx, req in enumerate(raw.extracted_requirements, start=1):
        if req.status == "Missing":
            verified_requirements.append(
                ExtractedRequirement(
                    id=f"req-{idx}",
                    type=req.type,
                    status="Missing",
                    risk_type=req.risk_type,
                    summary=req.summary.strip(),
                    quote=None,
                    start_index=None,
                    end_index=None,
                )
            )
            continue

        span = find_quote_span(normalized_text, req.quote or "")
        if span is None:
            filtered_claims_count += 1
            continue

        start, end = span
        verified_quotes_count += 1
        verified_requirements.append(
            ExtractedRequirement(
                id=f"req-{idx}",
                type=req.type,
                status=req.status,
                risk_type=req.risk_type,
                summary=req.summary.strip(),
                quote=normalized_text[start:end],
                start_index=start,
                end_index=end,
            )
        )

    # 2. Vague Terms
    verified_vague: list[VagueTerm] = []
    for idx, vt in enumerate(raw.vague_terms, start=1):
        span = find_quote_span(normalized_text, vt.surrounding_phrase)
        if span is None:
            span = find_quote_span(normalized_text, vt.term)
        if span is None:
            filtered_claims_count += 1
            continue

        start, end = span
        verified_quotes_count += 1
        verified_vague.append(
            VagueTerm(
                id=f"vague-{idx}",
                term=vt.term.strip(),
                surrounding_phrase=normalized_text[start:end],
                start_index=start,
                end_index=end,
                clarification_note=vt.clarification_note.strip(),
                risk_type=vt.risk_type,
            )
        )

    # 3. Feasibility Tensions (both quotes must verify)
    verified_tensions: list[FeasibilityTension] = []
    for idx, t in enumerate(raw.feasibility_tensions, start=1):
        span_a = find_quote_span(normalized_text, t.quote_a)
        span_b = find_quote_span(normalized_text, t.quote_b)
        if span_a is None or span_b is None:
            filtered_claims_count += 1
            continue

        sa, ea = span_a
        sb, eb = span_b
        verified_quotes_count += 2
        verified_tensions.append(
            FeasibilityTension(
                id=f"tension-{idx}",
                title=t.title.strip(),
                description=t.description.strip(),
                risk_type=t.risk_type,
                quote_a=normalized_text[sa:ea],
                start_a=sa,
                end_a=ea,
                quote_b=normalized_text[sb:eb],
                start_b=sb,
                end_b=eb,
            )
        )

    # 4. Draft Brief (7 standard fields, strict grounding)
    brief_fields: dict[str, BriefField] = {}
    for key, label in _BRIEF_FIELD_LABELS:
        raw_field: RawBriefField = getattr(raw.draft_brief, key)
        valid_quotes: list[VerifiedQuote] = []
        for q in raw_field.supporting_quotes:
            span = find_quote_span(normalized_text, q)
            if span is None:
                filtered_claims_count += 1
                continue
            s, e = span
            verified_quotes_count += 1
            valid_quotes.append(
                VerifiedQuote(quote=normalized_text[s:e], start_index=s, end_index=e)
            )

        if valid_quotes and not _is_tbc(raw_field.value):
            brief_fields[key] = BriefField(
                key=key,
                label=label,
                value=raw_field.value.strip(),
                authorship="Client-Stated",
                supporting_quotes=valid_quotes,
                builder_notes="",
            )
        else:
            if not _is_tbc(raw_field.value) and not valid_quotes:
                filtered_claims_count += 1
            brief_fields[key] = BriefField(
                key=key,
                label=label,
                value=TBC,
                authorship=TBC,
                supporting_quotes=[],
                builder_notes="",
            )

    draft_brief = DraftBrief(**brief_fields)

    # 5. Deliverables Checklist
    verified_deliverables: list[DeliverableItem] = []
    for idx, d in enumerate(raw.deliverables_checklist, start=1):
        if d.status == "Confirmed":
            span = find_quote_span(normalized_text, d.quote or "")
            if span is not None:
                s, e = span
                verified_quotes_count += 1
                verified_deliverables.append(
                    DeliverableItem(
                        id=f"deliv-{idx}",
                        item=d.item.strip(),
                        status="Confirmed",
                        quote=normalized_text[s:e],
                        start_index=s,
                        end_index=e,
                    )
                )
            else:
                filtered_claims_count += 1
                verified_deliverables.append(
                    DeliverableItem(
                        id=f"deliv-{idx}",
                        item=d.item.strip(),
                        status=TBC,
                        quote=None,
                        start_index=None,
                        end_index=None,
                    )
                )
        else:
            verified_deliverables.append(
                DeliverableItem(
                    id=f"deliv-{idx}",
                    item=d.item.strip(),
                    status=TBC,
                    quote=None,
                    start_index=None,
                    end_index=None,
                )
            )

    # 6. Client Questions (cap at 7, P0 before P1)
    sorted_questions = sorted(
        raw.client_questions,
        key=lambda q: 0 if q.priority == "P0" else 1,
    )[:7]
    verified_questions = [
        ClientQuestion(
            id=f"q-{idx}",
            priority=q.priority,
            question=q.question.strip(),
            reason=q.reason.strip(),
            risk_type=q.risk_type,
        )
        for idx, q in enumerate(sorted_questions, start=1)
    ]

    # 7. Audit Summary
    audit_summary = AuditSummary(
        input_char_count=len(normalized_text),
        verified_quotes_count=verified_quotes_count,
        filtered_claims_count=filtered_claims_count,
    )

    return AnalyzeResponse(
        normalized_text=normalized_text,
        audit_summary=audit_summary,
        extracted_requirements=verified_requirements,
        vague_terms=verified_vague,
        feasibility_tensions=verified_tensions,
        draft_brief=draft_brief,
        deliverables_checklist=verified_deliverables,
        client_questions=verified_questions,
    )
