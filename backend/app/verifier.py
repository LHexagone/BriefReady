"""Step 3: Python quote verifier, exact/normalized offset mapper, segment attribution, and TBC locker."""

import datetime
import re
import unicodedata

from app.schemas import (
    AnalyzeResponse,
    AuditSummary,
    BriefField,
    BriefFieldUpdate,
    ClientQuestion,
    DeliverableItem,
    DeterministicCheck,
    DraftBrief,
    ExtractedRequirement,
    FeasibilityTension,
    FilteredClaim,
    PromotedDeliverable,
    RawBriefField,
    RawExtractionResult,
    RawResolutionResult,
    ResolutionDiff,
    ResolvedTension,
    ResolveRequest,
    ScopeCreepAlert,
    SourceSegment,
    VagueTerm,
    VerifiedQuote,
)

_CURRENCY_RE = re.compile(r"(₹|\$|€|£)\s*([0-9][0-9,]*(?:\.[0-9]+)?)\s*(k|K)?")
_ISO_DATE_RE = re.compile(r"\b(202[4-9])-(\d{2})-(\d{2})\b")
_MONTH_MAP = {
    "jan": 1, "january": 1, "feb": 2, "february": 2, "mar": 3, "march": 3,
    "apr": 4, "april": 4, "may": 5, "jun": 6, "june": 6,
    "jul": 7, "july": 7, "aug": 8, "august": 8, "sep": 9, "sept": 9, "september": 9,
    "oct": 10, "october": 10, "nov": 11, "november": 11, "dec": 12, "december": 12,
}
_NAMED_DATE_RE = re.compile(
    r"\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|"
    r"Jul(?:y)?|Aug(?:ust)?|Sep(?:t|tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)"
    r"\s+(\d{1,2})(?:st|nd|rd|th)?(?:,\s*(202[4-9]))?\b",
    re.IGNORECASE,
)
_FIXED_HOLIDAYS = {
    (1, 1): "New Year's Day",
    (1, 26): "Republic Day (IN)",
    (7, 4): "Independence Day (US)",
    (8, 15): "Independence Day (IN)",
    (10, 2): "Gandhi Jayanti (IN)",
    (12, 25): "Christmas Day",
}


def run_deterministic_checks(text: str) -> list[DeterministicCheck]:
    """Run zero-hallucination pure-Python budget-math and calendar/holiday checks."""
    checks: list[DeterministicCheck] = []

    # 1. Budget-math / conflicting currency amounts check
    seen_amounts: list[tuple[str, float, str]] = []
    seen_values: set[tuple[str, float]] = set()
    for m in _CURRENCY_RE.finditer(text):
        sym = m.group(1)
        num_str = m.group(2).replace(",", "")
        mult = 1000.0 if m.group(3) else 1.0
        try:
            val = float(num_str) * mult
        except ValueError:
            continue
        if (sym, val) not in seen_values:
            seen_values.add((sym, val))
            seen_amounts.append((sym, val, m.group(0).strip()))

    if len(seen_amounts) >= 2:
        by_currency: dict[str, list[tuple[float, str]]] = {}
        for sym, val, raw in seen_amounts:
            by_currency.setdefault(sym, []).append((val, raw))
        for sym, vals in by_currency.items():
            if len(vals) >= 2:
                summary = " vs ".join(r for _, r in vals[:4])
                checks.append(
                    DeterministicCheck(
                        id=f"det-budget-{len(checks) + 1}",
                        kind="budget_math",
                        severity="warning",
                        title=f"Multiple {sym} figures detected ({summary})",
                        detail=(
                            "Verify whether these amounts are conflicting total budgets or "
                            "separate line items that should sum to a confirmed total."
                        ),
                        quote=vals[0][1],
                    )
                )

    # 2. Calendar weekend & fixed-holiday check
    checked_dates: set[tuple[int, int, int]] = set()
    found_dates: list[tuple[datetime.date, str]] = []
    for m in _ISO_DATE_RE.finditer(text):
        try:
            d = datetime.date(int(m.group(1)), int(m.group(2)), int(m.group(3)))
            if (d.year, d.month, d.day) not in checked_dates:
                checked_dates.add((d.year, d.month, d.day))
                found_dates.append((d, m.group(0)))
        except ValueError:
            continue
    for m in _NAMED_DATE_RE.finditer(text):
        month = _MONTH_MAP.get(m.group(1).lower())
        day = int(m.group(2))
        year = int(m.group(3)) if m.group(3) else 2026
        if month:
            try:
                d = datetime.date(year, month, day)
                if (d.year, d.month, d.day) not in checked_dates:
                    checked_dates.add((d.year, d.month, d.day))
                    found_dates.append((d, m.group(0)))
            except ValueError:
                continue

    for d, raw_date in found_dates[:3]:
        hol = _FIXED_HOLIDAYS.get((d.month, d.day))
        if hol:
            checks.append(
                DeterministicCheck(
                    id=f"det-cal-{len(checks) + 1}",
                    kind="calendar",
                    severity="warning",
                    title=f"Target date falls on {hol} ({raw_date})",
                    detail="Confirm whether launch/delivery support is expected on this public holiday.",
                    quote=raw_date,
                )
            )
        elif d.weekday() >= 5:
            day_name = "Saturday" if d.weekday() == 5 else "Sunday"
            checks.append(
                DeterministicCheck(
                    id=f"det-cal-{len(checks) + 1}",
                    kind="calendar",
                    severity="warning",
                    title=f"Target date falls on a {day_name} ({raw_date})",
                    detail="Verify if weekend deployment or sign-off availability is confirmed.",
                    quote=raw_date,
                )
            )

    return checks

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

_BRIEF_FIELD_LABEL_MAP = dict(_BRIEF_FIELD_LABELS)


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


def _locate_segment(
    start: int,
    end: int,
    segments: list[SourceSegment],
) -> SourceSegment | None:
    """Find the ``SourceSegment`` owning the character span ``(start, end)``."""
    for seg in segments:
        if seg.char_offset_start <= start < seg.char_offset_end:
            return seg
    for seg in segments:
        if seg.char_offset_start < end and start < seg.char_offset_end:
            return seg
    return None


def _is_tbc(value: str) -> bool:
    stripped = (value or "").strip().lower()
    return stripped in {"", "to be confirmed", "tbc", "tbd", "none", "n/a", "unknown"}


def verify_extraction(
    normalized_text: str,
    raw: RawExtractionResult,
    segments: list[SourceSegment] | None = None,
    pii_redacted_server_side: bool = False,
) -> AnalyzeResponse:
    """Verify every extracted claim against ``normalized_text``.

    Unverified quotes are dropped and counted in ``filtered_claims_count``.
    Unsupported Draft Brief fields and Deliverables are locked to ``"To be confirmed"``.
    When ``segments`` are provided, each verified quote is attributed to its owning
    ``segment_id`` and ``source_label``.
    """
    seg_list = segments or []
    verified_quotes_count = 0
    filtered_claims_count = 0
    filtered_claims: list[FilteredClaim] = []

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
                    segment_id=None,
                    source_label=None,
                )
            )
            continue

        span = find_quote_span(normalized_text, req.quote or "")
        if span is None:
            filtered_claims_count += 1
            filtered_claims.append(
                FilteredClaim(
                    category="Requirement",
                    claim=req.summary.strip(),
                    reason="Supporting quote not found verbatim in source text.",
                )
            )
            continue

        start, end = span
        seg = _locate_segment(start, end, seg_list)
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
                segment_id=seg.segment_id if seg else None,
                source_label=seg.source_label if seg else None,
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
            filtered_claims.append(
                FilteredClaim(
                    category="Vague Term",
                    claim=vt.term.strip(),
                    reason="Phrase not found verbatim in source text.",
                )
            )
            continue

        start, end = span
        seg = _locate_segment(start, end, seg_list)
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
                segment_id=seg.segment_id if seg else None,
                source_label=seg.source_label if seg else None,
            )
        )

    # 3. Feasibility Tensions (both quotes must verify)
    verified_tensions: list[FeasibilityTension] = []
    for idx, t in enumerate(raw.feasibility_tensions, start=1):
        span_a = find_quote_span(normalized_text, t.quote_a)
        span_b = find_quote_span(normalized_text, t.quote_b)
        if span_a is None or span_b is None:
            filtered_claims_count += 1
            filtered_claims.append(
                FilteredClaim(
                    category="Tension",
                    claim=t.title.strip(),
                    reason="One or both contradiction quotes were not found verbatim in source text.",
                )
            )
            continue

        sa, ea = span_a
        sb, eb = span_b
        seg_a = _locate_segment(sa, ea, seg_list)
        seg_b = _locate_segment(sb, eb, seg_list)
        is_cross = bool(seg_a and seg_b and seg_a.segment_id != seg_b.segment_id)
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
                segment_id_a=seg_a.segment_id if seg_a else None,
                source_label_a=seg_a.source_label if seg_a else None,
                segment_id_b=seg_b.segment_id if seg_b else None,
                source_label_b=seg_b.source_label if seg_b else None,
                is_cross_message=is_cross,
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
            seg = _locate_segment(s, e, seg_list)
            verified_quotes_count += 1
            valid_quotes.append(
                VerifiedQuote(
                    quote=normalized_text[s:e],
                    start_index=s,
                    end_index=e,
                    segment_id=seg.segment_id if seg else None,
                    source_label=seg.source_label if seg else None,
                )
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
                seg = _locate_segment(s, e, seg_list)
                verified_quotes_count += 1
                verified_deliverables.append(
                    DeliverableItem(
                        id=f"deliv-{idx}",
                        item=d.item.strip(),
                        status="Confirmed",
                        quote=normalized_text[s:e],
                        start_index=s,
                        end_index=e,
                        segment_id=seg.segment_id if seg else None,
                        source_label=seg.source_label if seg else None,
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
                        segment_id=None,
                        source_label=None,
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
                    segment_id=None,
                    source_label=None,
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
        segments=seg_list,
        pii_redacted_server_side=pii_redacted_server_side,
        filtered_claims=filtered_claims,
        deterministic_checks=run_deterministic_checks(normalized_text),
    )


def verify_resolution(
    reply_corpus: str,
    reply_segments: list[SourceSegment],
    req: ResolveRequest,
    raw: RawResolutionResult,
) -> ResolutionDiff:
    """Verify every proposed resolution quote word-for-word against ``reply_corpus``.

    Unverified claims are dropped and counted in ``filtered_claims_count``.
    ``builder_notes`` on existing brief fields are never silently overwritten.
    """
    verified_quotes_count = 0
    filtered_claims_count = 0

    tensions_by_id = {t.id: t for t in req.open_tensions}
    delivs_by_id = {d.id: d for d in req.deliverables}

    resolved_tensions: list[ResolvedTension] = []
    seen_tensions: set[str] = set()
    for rt in raw.resolved_tensions:
        target = tensions_by_id.get(rt.tension_id)
        if not target or rt.tension_id in seen_tensions:
            filtered_claims_count += 1
            continue
        span = find_quote_span(reply_corpus, rt.quote)
        if span is None:
            filtered_claims_count += 1
            continue
        s, e = span
        seg = _locate_segment(s, e, reply_segments)
        verified_quotes_count += 1
        seen_tensions.add(rt.tension_id)
        resolved_tensions.append(
            ResolvedTension(
                tension_id=target.id,
                title=target.title,
                resolution_summary=rt.resolution_summary.strip(),
                verified_quote=VerifiedQuote(
                    quote=reply_corpus[s:e],
                    start_index=s,
                    end_index=e,
                    segment_id=seg.segment_id if seg else None,
                    source_label=seg.source_label if seg else f"Client Reply #{req.reply_round}",
                ),
            )
        )

    updated_fields: list[BriefFieldUpdate] = []
    seen_fields: set[str] = set()
    for fu in raw.updated_brief_fields:
        if fu.field_key not in _BRIEF_FIELD_LABEL_MAP or fu.field_key in seen_fields:
            filtered_claims_count += 1
            continue
        if _is_tbc(fu.proposed_value):
            continue
        span = find_quote_span(reply_corpus, fu.quote)
        if span is None:
            filtered_claims_count += 1
            continue
        s, e = span
        seg = _locate_segment(s, e, reply_segments)
        existing_field: BriefField = getattr(req.current_brief, fu.field_key)
        verified_quotes_count += 1
        seen_fields.add(fu.field_key)
        updated_fields.append(
            BriefFieldUpdate(
                field_key=fu.field_key,
                field_label=_BRIEF_FIELD_LABEL_MAP[fu.field_key],
                previous_value=existing_field.value,
                proposed_value=fu.proposed_value.strip(),
                authorship="Client-Stated",
                verified_quote=VerifiedQuote(
                    quote=reply_corpus[s:e],
                    start_index=s,
                    end_index=e,
                    segment_id=seg.segment_id if seg else None,
                    source_label=seg.source_label if seg else f"Client Reply #{req.reply_round}",
                ),
                has_builder_notes=bool(existing_field.builder_notes.strip()),
            )
        )

    promoted_deliverables: list[PromotedDeliverable] = []
    seen_delivs: set[str] = set()
    for pd in raw.promoted_deliverables:
        target = delivs_by_id.get(pd.deliverable_id)
        if not target or target.status == "Confirmed" or pd.deliverable_id in seen_delivs:
            filtered_claims_count += 1
            continue
        span = find_quote_span(reply_corpus, pd.quote)
        if span is None:
            filtered_claims_count += 1
            continue
        s, e = span
        seg = _locate_segment(s, e, reply_segments)
        verified_quotes_count += 1
        seen_delivs.add(pd.deliverable_id)
        promoted_deliverables.append(
            PromotedDeliverable(
                deliverable_id=target.id,
                item=target.item,
                previous_status=target.status,
                new_status="Confirmed",
                verified_quote=VerifiedQuote(
                    quote=reply_corpus[s:e],
                    start_index=s,
                    end_index=e,
                    segment_id=seg.segment_id if seg else None,
                    source_label=seg.source_label if seg else f"Client Reply #{req.reply_round}",
                ),
            )
        )

    scope_creep_alerts: list[ScopeCreepAlert] = []
    for idx, alert in enumerate(raw.scope_creep_alerts, start=1):
        span = find_quote_span(reply_corpus, alert.quote)
        if span is None:
            filtered_claims_count += 1
            continue
        s, e = span
        seg = _locate_segment(s, e, reply_segments)
        verified_quotes_count += 1
        scope_creep_alerts.append(
            ScopeCreepAlert(
                id=f"creep-{idx}",
                summary=alert.summary.strip(),
                impact_type=alert.impact_type,
                verified_quote=VerifiedQuote(
                    quote=reply_corpus[s:e],
                    start_index=s,
                    end_index=e,
                    segment_id=seg.segment_id if seg else None,
                    source_label=seg.source_label if seg else f"Client Reply #{req.reply_round}",
                ),
                recommended_action=alert.recommended_action.strip(),
            )
        )

    # Compute still_open_items if LLM didn't populate any
    still_open = [item.strip() for item in raw.still_open_items if item.strip()]
    if not still_open:
        for t in req.open_tensions:
            if t.id not in seen_tensions:
                still_open.append(f"Tension: {t.title}")
        for key, label in _BRIEF_FIELD_LABELS:
            f: BriefField = getattr(req.current_brief, key)
            if f.authorship == TBC and key not in seen_fields:
                still_open.append(f"{label} (To be confirmed)")

    return ResolutionDiff(
        resolved_tensions=resolved_tensions,
        updated_brief_fields=updated_fields,
        promoted_deliverables=promoted_deliverables,
        scope_creep_alerts=scope_creep_alerts,
        still_open_items=still_open,
        verified_quotes_count=verified_quotes_count,
        filtered_claims_count=filtered_claims_count,
        reply_source_label=f"Client Reply #{req.reply_round}",
    )
